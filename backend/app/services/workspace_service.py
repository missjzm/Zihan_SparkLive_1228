from __future__ import annotations

import json
from pathlib import Path
from sqlite3 import Connection
from typing import Optional

from ..db import initialize, transaction
from ..schemas import Payload, Workspace
from .auth_service import seed_accounts
from .project_store import (
    ServiceError, active_key, bump_revision, check_owner, initialize_selection, load, meta, require_project,
    revision, save, set_meta,
)
from .seed_data import sample_projects
from .red_packet_service import live_pools


def prepare(path: Path) -> None:
    initialize(path)
    with transaction(path, write=True) as conn:
        seed_accounts(conn)
        if not meta(conn, "schema_version") and not conn.execute("SELECT 1 FROM projects").fetchone():
            for project in reversed(sample_projects()):
                save(conn, project, creator=initial_owner(project["id"]))
        for row in conn.execute("SELECT id FROM projects WHERE owner_id=''").fetchall():
            conn.execute("UPDATE projects SET owner_id=? WHERE id=?", (initial_owner(row[0]), row[0]))
        if meta(conn, "schema_version") in ("", "1"):
            previous = meta(conn, "active_project_id")
            if previous and not meta(conn, "active_project_id:usr-admin"):
                set_meta(conn, "active_project_id:usr-admin", previous)
            for user in conn.execute("SELECT id,role FROM users"):
                initialize_selection(conn, dict(user))
            set_meta(conn, "schema_version", "2")


def initial_owner(pid: str) -> str:
    return "usr-sparkuser" if pid in ("proj-sample-gala", "proj-sample-team") else "usr-admin"


def get_project(path: Path, project_id: str, user: Optional[Payload]) -> Payload:
    with transaction(path) as conn:
        return live_pools(conn, load(conn, project_id, user))


def snapshot(conn: Connection, user: Payload) -> tuple[Payload, str]:
    query = "SELECT payload_json, owner_id FROM projects"
    params = ()
    if user["role"] != "admin":
        query += " WHERE owner_id=?"
        params = (user["id"],)
    rows = conn.execute(query + " ORDER BY updated_at DESC, rowid DESC", params)
    projects = [live_pools(conn, dict(json.loads(row[0]), ownerId=row[1])) for row in rows]
    active = meta(conn, active_key(user))
    if not any(p["id"] == active for p in projects):
        active = projects[0]["id"] if projects else ""
    return {"projects": projects, "activeId": active}, revision(conn, user)


def workspace(path: Path, user: Payload) -> tuple[Payload, str]:
    with transaction(path) as conn:
        return snapshot(conn, user)


def check_revision(conn: Connection, user: Payload, expected: Optional[str]) -> None:
    if expected is not None and expected != revision(conn, user):
        raise ServiceError("工作区已有更新，请同步后重试", 409)


def remove(conn: Connection, pid: str, owner: str) -> None:
    conn.execute("DELETE FROM projects WHERE id=?", (pid,))
    conn.execute("DELETE FROM workspace_meta WHERE key GLOB 'active_project_id:*' AND value=?", (pid,))
    bump_revision(conn, owner)


def select_project(conn: Connection, user: Payload, pid: str) -> bool:
    key = active_key(user)
    if meta(conn, key) == pid:
        return False
    set_meta(conn, key, pid)
    bump_revision(conn, user["id"], personal=True)
    return True


def replace(path: Path, user: Payload, body: Workspace,
            expected: Optional[str]) -> tuple[Payload, str, list[str]]:
    projects = {p.id: p.model_dump() for p in body.projects}
    if len(projects) != len(body.projects):
        raise ServiceError("活动 ID 重复")
    with transaction(path, write=True) as conn:
        previous = {p["id"]: p for p in snapshot(conn, user)[0]["projects"]}
        for pid in (projects.keys() | {body.activeId}) - previous.keys():
            row = conn.execute("SELECT owner_id FROM projects WHERE id=?", (pid,)).fetchone()
            if row:
                check_owner(user, row[0])
        if body.activeId not in projects and (projects or body.activeId):
            raise ServiceError("当前活动不存在")
        check_revision(conn, user, expected)
        removed = previous.keys() - projects.keys()
        changed = [pid for pid, p in projects.items() if previous.get(pid) != p]
        for pid in removed:
            remove(conn, pid, previous[pid]["ownerId"])
        for pid in changed:
            save(conn, projects[pid], creator=user["id"])
        select_project(conn, user, body.activeId)
        return (*snapshot(conn, user), changed + list(removed))


def activate(path: Path, user: Payload, project_id: str, expected: Optional[str]) -> tuple[str, bool]:
    with transaction(path, write=True) as conn:
        require_project(conn, project_id, user)
        check_revision(conn, user, expected)
        changed = select_project(conn, user, project_id)
        return revision(conn, user), changed


def write_project(path: Path, user: Payload, project: Payload, project_id: Optional[str] = None,
                  expected: Optional[str] = None) -> tuple[Payload, str]:
    with transaction(path, write=True) as conn:
        if project_id is not None:
            require_project(conn, project_id, user)
            if project_id != project["id"]:
                raise ServiceError("活动 ID 不一致")
            check_revision(conn, user, expected)
        else:
            row = conn.execute("SELECT owner_id FROM projects WHERE id=?", (project["id"],)).fetchone()
            if row:
                check_owner(user, row[0])
                raise ServiceError("活动已存在", 409)
        save(conn, project, creator=user["id"])
        initialize_selection(conn, user)
        return project, revision(conn, user)


def delete_project(path: Path, user: Payload, project_id: str) -> None:
    with transaction(path, write=True) as conn:
        remove(conn, project_id, require_project(conn, project_id, user))
        initialize_selection(conn, user)
