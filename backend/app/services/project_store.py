from __future__ import annotations

import json
import time
from sqlite3 import Connection
from typing import Optional

from ..schemas import Payload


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


def active_key(user: Payload) -> str:
    return "active_project_id:" + user["id"]


def initialize_selection(conn: Connection, user: Payload) -> None:
    if meta(conn, active_key(user)):
        return
    row = conn.execute(
        """SELECT id FROM projects WHERE owner_id=? OR ?='admin'
           ORDER BY updated_at DESC, rowid DESC LIMIT 1""", (user["id"], user["role"])
    ).fetchone()
    set_meta(conn, active_key(user), row[0] if row else "")


def revision(conn: Connection, user: Payload) -> str:
    return meta(conn, "revision:" + user["id"]) or "0"


def bump_revision(conn: Connection, owner: str, *, personal: bool = False) -> None:
    # Project edits affect their owner and all admins. Selection changes are private.
    conn.execute(
        """INSERT INTO workspace_meta(key,value)
           SELECT 'revision:' || id, '1' FROM users WHERE id=? OR (role='admin' AND ?=0)
           ON CONFLICT(key) DO UPDATE SET value=value+1""", (owner, personal)
    )


def can_manage(user: Optional[Payload], owner: str) -> bool:
    return bool(user and (user["role"] == "admin" or user["id"] == owner))


def check_owner(user: Payload, owner: str) -> None:
    if not can_manage(user, owner):
        raise ServiceError("无权管理该活动", 403)


def require_project(conn: Connection, pid: str, user: Optional[Payload]) -> str:
    row = conn.execute("SELECT owner_id FROM projects WHERE id=?", (pid,)).fetchone()
    if not row:
        raise ServiceError("未找到该活动", 404)
    if user is None:
        raise ServiceError("请先登录", 401)
    check_owner(user, row[0])
    return row[0]


def load(conn: Connection, project_id: str, user: Optional[Payload] = None) -> Payload:
    row = conn.execute("SELECT payload_json,owner_id FROM projects WHERE id=?", (project_id,)).fetchone()
    if not row:
        raise ServiceError("未找到该活动", 404)
    if user is not None:
        check_owner(user, row["owner_id"])
    return dict(json.loads(row[0]), ownerId=row["owner_id"])


def save(conn: Connection, project: Payload, *, creator: Optional[str] = None) -> None:
    row = conn.execute("SELECT updated_at,owner_id FROM projects WHERE id=?", (project["id"],)).fetchone()
    owner = row["owner_id"] if row else creator
    if not owner:
        raise ServiceError("创建活动需要指定所属账号")
    if not row and conn.execute("SELECT 1 FROM draw_audit_logs WHERE project_id=?", (project["id"],)).fetchone():
        raise ServiceError("该活动 ID 已关联历史抽奖记录，请使用新 ID", 409)
    project["updatedAt"] = max(now_ms(), row[0] + 1 if row else 0)
    project.pop("ownerId", None)
    conn.execute(
        """INSERT INTO projects(id,title,status,payload_json,updated_at,owner_id) VALUES (?,?,?,?,?,?)
           ON CONFLICT(id) DO UPDATE SET title=excluded.title, status=excluded.status,
           payload_json=excluded.payload_json, updated_at=excluded.updated_at, version=version+1""",
        (project["id"], project["title"], project["status"],
         json.dumps(project, ensure_ascii=False), project["updatedAt"], owner),
    )
    project["ownerId"] = owner
    bump_revision(conn, owner)
