from __future__ import annotations

import json
import time
from pathlib import Path
from sqlite3 import Connection
from typing import Optional

from ..db import initialize, transaction
from ..schemas import Payload, Workspace
from .seed_data import sample_projects


class ServiceError(Exception):
    def __init__(self, detail: str, status: int = 400) -> None:
        super().__init__(detail)
        self.status = status


def now_ms() -> int:
    return time.time_ns() // 1_000_000


def meta(conn: Connection, key: str) -> str:
    row = conn.execute("SELECT value FROM workspace_meta WHERE key=?", (key,)).fetchone()
    return row[0] if row else ""


def set_meta(conn: Connection, key: str, value: str) -> None:
    conn.execute("INSERT OR REPLACE INTO workspace_meta VALUES (?, ?)", (key, value))


def bump_revision(conn: Connection) -> None:
    set_meta(conn, "revision", str(int(meta(conn, "revision") or 0) + 1))


def prepare(path: Path) -> None:
    initialize(path)
    with transaction(path, write=True) as conn:
        if meta(conn, "schema_version"):
            return
        set_meta(conn, "schema_version", "1")
        first = conn.execute("SELECT id FROM projects LIMIT 1").fetchone()
        if first:
            set_meta(conn, "active_project_id", first[0])
            bump_revision(conn)
            return
        samples = sample_projects()
        for project in reversed(samples):
            save(conn, project)
        set_meta(conn, "active_project_id", samples[0]["id"])


def load(conn: Connection, project_id: str) -> Payload:
    row = conn.execute("SELECT payload_json FROM projects WHERE id=?", (project_id,)).fetchone()
    if not row:
        raise ServiceError("未找到该活动", 404)
    return json.loads(row[0])


def save(conn: Connection, project: Payload) -> None:
    row = conn.execute("SELECT updated_at FROM projects WHERE id=?", (project["id"],)).fetchone()
    project["updatedAt"] = max(now_ms(), row[0] + 1 if row else 0)
    conn.execute(
        """INSERT INTO projects(id,title,status,payload_json,updated_at) VALUES (?,?,?,?,?)
           ON CONFLICT(id) DO UPDATE SET title=excluded.title, status=excluded.status,
           payload_json=excluded.payload_json, updated_at=excluded.updated_at, version=version+1""",
        (project["id"], project["title"], project["status"],
         json.dumps(project, ensure_ascii=False), project["updatedAt"]),
    )
    bump_revision(conn)


def get_project(path: Path, project_id: str) -> Payload:
    with transaction(path) as conn:
        return load(conn, project_id)


def snapshot(conn: Connection) -> tuple[Payload, str]:
    rows = conn.execute("SELECT payload_json FROM projects ORDER BY updated_at DESC, rowid DESC")
    data = {"projects": [json.loads(row[0]) for row in rows], "activeId": meta(conn, "active_project_id")}
    return data, meta(conn, "revision")


def workspace(path: Path) -> tuple[Payload, str]:
    with transaction(path) as conn:
        return snapshot(conn)


def check_revision(conn: Connection, revision: Optional[str]) -> None:
    if revision is not None and revision != meta(conn, "revision"):
        raise ServiceError("工作区已有更新，请同步后重试", 409)


def require_project(conn: Connection, project_id: str) -> None:
    if not conn.execute("SELECT 1 FROM projects WHERE id=?", (project_id,)).fetchone():
        raise ServiceError("未找到该活动", 404)


def replace(path: Path, body: Workspace, revision: Optional[str]) -> tuple[Payload, str, list[str]]:
    projects = {p.id: p.model_dump() for p in body.projects}
    if len(projects) != len(body.projects):
        raise ServiceError("活动 ID 重复")
    if body.activeId not in projects and (projects or body.activeId):
        raise ServiceError("当前活动不存在")
    with transaction(path, write=True) as conn:
        check_revision(conn, revision)
        previous = {p["id"]: p for p in snapshot(conn)[0]["projects"]}
        removed = previous.keys() - projects.keys()
        changed = [pid for pid, p in projects.items() if previous.get(pid) != p]
        conn.executemany("DELETE FROM projects WHERE id=?", [(pid,) for pid in removed])
        for pid in changed:
            save(conn, projects[pid])
        if removed or body.activeId != meta(conn, "active_project_id"):
            set_meta(conn, "active_project_id", body.activeId)
            bump_revision(conn)
        return (*snapshot(conn), changed + list(removed))


def activate(path: Path, project_id: str, revision: Optional[str] = None) -> tuple[str, bool]:
    with transaction(path, write=True) as conn:
        require_project(conn, project_id)
        check_revision(conn, revision)
        changed = meta(conn, "active_project_id") != project_id
        if changed:
            set_meta(conn, "active_project_id", project_id)
            bump_revision(conn)
        return meta(conn, "revision"), changed


def write_project(path: Path, project: Payload, project_id: Optional[str] = None,
                  revision: Optional[str] = None) -> tuple[Payload, str]:
    with transaction(path, write=True) as conn:
        if project_id is not None:
            if project_id != project["id"]:
                raise ServiceError("活动 ID 不一致")
            check_revision(conn, revision)
            require_project(conn, project_id)
        elif conn.execute("SELECT 1 FROM projects WHERE id=?", (project["id"],)).fetchone():
            raise ServiceError("活动已存在", 409)
        save(conn, project)
        if not meta(conn, "active_project_id"):
            set_meta(conn, "active_project_id", project["id"])
        return project, meta(conn, "revision")


def delete_project(path: Path, project_id: str) -> None:
    with transaction(path, write=True) as conn:
        if not conn.execute("DELETE FROM projects WHERE id=?", (project_id,)).rowcount:
            raise ServiceError("未找到该活动", 404)
        if meta(conn, "active_project_id") == project_id:
            row = conn.execute("SELECT id FROM projects ORDER BY updated_at DESC LIMIT 1").fetchone()
            set_meta(conn, "active_project_id", row[0] if row else "")
        bump_revision(conn)
