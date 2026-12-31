from __future__ import annotations

import re
from pathlib import Path
from sqlite3 import Connection, Row
from time import monotonic
from typing import Literal, Optional
from uuid import uuid4

from pydantic import BaseModel, Field

from ..db import transaction
from ..schemas import Payload
from .project_store import ServiceError, load, now_ms, require_project

SENSITIVE = ("广告", "刷单", "加微信", "赌博", "博彩", "色情", "诈骗", "傻逼", "敏感词")


class Submission(BaseModel):
    content: str
    senderName: str = ""
    senderId: str = Field("", max_length=160)
    avatarText: str = ""
    avatarColor: str = "bg-violet-500"
    color: str = "#FFFFFF"
    role: Literal["participant", "host"] = "participant"


Action = Literal["approve", "reject", "pin", "unpin", "delete", "mute", "unmute"]


class Moderation(BaseModel):
    action: Action


def settings(project: Payload) -> tuple[bool, str]:
    screens = project.get("screens") or []
    main = screens[0].get("config", {}) if screens else {}
    style = project.get("globalStyle") or {}
    enabled = main.get("danmakuEnabled", style.get("danmakuEnabled", style.get("danmakuMode") != "off"))
    override = (project.get("liveState") or {}).get("danmakuVisible")
    for stage in project.get("stages", []):
        if not stage.get("enabled"):
            continue
        if "danmaku" in stage.get("moduleId", "") or "弹幕" in (stage.get("name", "") + stage.get("play", "")):
            mode = (stage.get("settings") or {}).get("danmakuAuditMode")
            return override is not False, mode if mode in ("manual", "direct") else "autoFilter"
    return bool(enabled if override is None else override), "autoFilter"


def needs_review(mode: str, content: str) -> bool:
    if mode != "autoFilter":
        return mode == "manual"
    normalized = "".join(content.split()).casefold()
    return any(word in normalized for word in SENSITIVE)


def serialize(row: Row) -> Payload:
    return {
        "id": row["id"], "projectId": row["project_id"], "senderId": row["sender_id"],
        "senderName": row["sender_name"], "avatarText": row["avatar_text"],
        "avatarColor": row["avatar_color"], "content": row["content"], "color": row["color"],
        "role": row["role"], "status": row["status"], "pinned": bool(row["pinned"]),
        "createdAt": row["created_at"],
    }


def lookup(conn: Connection, pid: str, mid: str) -> Payload:
    row = conn.execute("SELECT * FROM danmaku_messages WHERE project_id=? AND id=?", (pid, mid)).fetchone()
    if not row:
        raise ServiceError("弹幕不存在或已删除", 404)
    return serialize(row)


def history(conn: Connection, pid: str, status: str, limit: int) -> list[Payload]:
    query = "SELECT * FROM danmaku_messages WHERE project_id=?"
    params = [pid]
    if status != "all":
        query += " AND status=?"
        params.append(status)
    rows = conn.execute(query + " ORDER BY created_at DESC, rowid DESC LIMIT ?", (*params, min(200, limit)))
    return [serialize(row) for row in rows]


class DanmakuService:
    def __init__(self, path: Path) -> None:
        self.path = path
        self.recent: dict[tuple[str, str], float] = {}
        self.configs: dict[str, tuple[int, bool, str]] = {}

    def config(self, conn: Connection, pid: str) -> tuple[str, bool, str]:
        # Keep large rosters out of the send path. save() advances updated_at on every edit.
        row = conn.execute("SELECT status, updated_at FROM projects WHERE id=?", (pid,)).fetchone()
        if not row:
            raise ServiceError("未找到该活动", 404)
        cached = self.configs.get(pid)
        if not cached or cached[0] != row["updated_at"]:
            cached = (row["updated_at"], *settings(load(conn, pid)))
            self.configs[pid] = cached
        return row["status"], cached[1], cached[2]

    def list_messages(self, pid: str, status: str, limit: int, user: Optional[Payload]) -> Payload:
        with transaction(self.path) as conn:
            if status != "approved":
                require_project(conn, pid, user)
            _, enabled, audit = self.config(conn, pid)
            counts = dict(conn.execute(
                "SELECT status, count(*) FROM danmaku_messages WHERE project_id=? GROUP BY status", (pid,)
            ))
            stats = {"total": sum(counts.values()), "approved": counts.get("approved", 0),
                     "pending": counts.get("pending", 0)}
            pinned = conn.execute(
                "SELECT * FROM danmaku_messages WHERE project_id=? AND pinned=1", (pid,)
            ).fetchone()
            return {"items": history(conn, pid, status, limit), "stats": stats,
                    "pinned": serialize(pinned) if pinned and status != "pending" else None,
                    "auditMode": audit, "enabled": enabled}

    def check_rate(self, pid: str, sender: str) -> None:
        # BEGIN IMMEDIATE serializes writers. Dict insertion order lets us expire old keys cheaply.
        now = monotonic()
        while self.recent:
            oldest = next(iter(self.recent))
            if now - self.recent[oldest] < 2:
                break
            del self.recent[oldest]
        if (pid, sender) in self.recent:
            raise ServiceError("发得太快啦，请间隔 2 秒再发送", 429)
        self.recent[pid, sender] = now

    def submit(self, pid: str, body: Submission, user: Optional[Payload]) -> Payload:
        content = body.content.strip()
        if not 1 <= len(content) <= 80:
            raise ServiceError("请输入 1 至 80 个字的弹幕")
        with transaction(self.path, write=True) as conn:
            project_status, _, mode = self.config(conn, pid)
            if project_status == "ended":
                raise ServiceError("活动已结束，无法继续发送弹幕")
            host = body.role == "host" and user is not None
            if host:
                require_project(conn, pid, user)
            else:
                self.check_sender(conn, pid, body.senderId.strip())
            status = "pending" if not host and needs_review(mode, content) else "approved"
            name = body.senderName.strip()[:32] or ("主持人" if host else "现场嘉宾")
            avatar = body.avatarText.strip()[:2] or name[0]
            bg = body.avatarColor if re.fullmatch(r"bg-[a-z]+-[1-9]00", body.avatarColor) else "bg-violet-500"
            color = body.color if re.fullmatch(r"#[a-fA-F0-9]{6}", body.color) else "#FFFFFF"
            mid = uuid4().hex
            conn.execute(
                """INSERT INTO danmaku_messages
                (id,project_id,sender_id,sender_name,avatar_text,avatar_color,content,color,role,status,created_at)
                VALUES (?,?,?,?,?,?,?,?,?,?,?)""",
                (mid, pid, body.senderId.strip(), name, avatar, bg, content, color, "host" if host else "participant", status, now_ms()),
            )
            return {"message": lookup(conn, pid, mid), "auditMode": mode}

    def check_sender(self, conn: Connection, pid: str, sender: str) -> None:
        query = "SELECT 1 FROM danmaku_mutes WHERE project_id=? AND sender_id=?"
        if conn.execute(query, (pid, sender)).fetchone():
            raise ServiceError("您已被主持人禁言", 403)
        self.check_rate(pid, sender)

    def moderate(self, pid: str, mid: str, action: Action, user: Payload) -> Payload:
        with transaction(self.path, write=True) as conn:
            require_project(conn, pid, user)
            message = lookup(conn, pid, mid)
            return apply_moderation(conn, pid, message, action)

    def clear(self, pid: str, user: Payload) -> None:
        with transaction(self.path, write=True) as conn:
            require_project(conn, pid, user)
            conn.execute("DELETE FROM danmaku_messages WHERE project_id=?", (pid,))


def apply_moderation(conn: Connection, pid: str, message: Payload, action: Action) -> Payload:
    mid = message["id"]
    if action in ("mute", "unmute"):
        if not message["senderId"]:
            raise ServiceError("此弹幕没有可识别的发送人")
        query = ("INSERT OR IGNORE INTO danmaku_mutes VALUES(?,?)" if action == "mute"
                 else "DELETE FROM danmaku_mutes WHERE project_id=? AND sender_id=?")
        conn.execute(query, (pid, message["senderId"]))
        return {"type": "DANMAKU_UPDATED", "message": message}
    if action in ("reject", "delete"):
        conn.execute("DELETE FROM danmaku_messages WHERE id=?", (mid,))
        return {"type": "DANMAKU_REMOVED", "messageId": mid, "status": message["status"]}
    event = "DANMAKU_UPDATED"
    if action == "approve" and message["status"] == "pending":
        conn.execute("UPDATE danmaku_messages SET status='approved' WHERE id=?", (mid,))
        event = "DANMAKU_NEW"
    elif action in ("pin", "unpin"):
        if message["status"] != "approved":
            raise ServiceError("请先通过审核再置顶")
        if action == "pin":
            conn.execute("UPDATE danmaku_messages SET pinned=0 WHERE project_id=? AND pinned=1", (pid,))
        conn.execute("UPDATE danmaku_messages SET pinned=? WHERE id=?", (action == "pin", mid))
    return {"type": event, "message": lookup(conn, pid, mid)}
