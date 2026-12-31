from __future__ import annotations

import hashlib
import hmac
import os
import secrets
from pathlib import Path
from sqlite3 import Connection, Row
from typing import Literal, Optional
from uuid import uuid4

from pydantic import BaseModel, Field

from ..db import transaction
from ..schemas import Payload
from .project_store import ServiceError, bump_revision, initialize_selection, now_ms, save
from .seed_data import sample_projects

SESSION_SECONDS = 14 * 86400
Role = Literal["admin", "user"]


class Login(BaseModel):
    username: str
    password: str


class Registration(Login):
    password: str = Field(min_length=6)
    displayName: str = ""


class NewUser(Registration):
    role: Role = "user"
    seedSample: bool = True


class UpdateUser(BaseModel):
    role: Optional[Role] = None
    displayName: Optional[str] = None
    active: Optional[bool] = None
    password: Optional[str] = Field(None, min_length=6)


def hash_password(password: str, salt: Optional[bytes] = None) -> str:
    salt = salt or secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 200_000)
    return f"pbkdf2_sha256$200000${salt.hex()}${digest.hex()}"


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def profile(row: Row) -> Payload:
    return dict(id=row["id"], username=row["username"], displayName=row["display_name"],
                role=row["role"], active=bool(row["active"]), createdAt=row["created_at"])


def insert_user(conn: Connection, uid: str, username: str, name: str, role: Role, encoded: str) -> None:
    now = now_ms()
    conn.execute(
        """INSERT INTO users(id,username,display_name,role,password_hash,created_at,updated_at)
           VALUES(?,?,?,?,?,?,?)""", (uid, username, name or username, role, encoded, now, now)
    )


def seed_accounts(conn: Connection) -> None:
    defaults = [
        ("admin", "系统管理员", "admin", "SPARKLIVE_ADMIN_PASSWORD", "SparkAdmin2027!"),
        ("sparkuser", "活动主办方", "user", "SPARKLIVE_USER_PASSWORD", "SparkUser2027!"),
    ]
    for username, name, role, env, fallback in defaults:
        if not conn.execute("SELECT 1 FROM users WHERE username=?", (username,)).fetchone():
            insert_user(conn, "usr-" + username, username, name, role, hash_password(os.getenv(env) or fallback))


def issue_session(conn: Connection, user: Payload) -> Payload:
    token = secrets.token_urlsafe(32)
    now = now_ms()
    conn.execute("DELETE FROM user_sessions WHERE expires_at<=?", (now,))
    conn.execute("INSERT INTO user_sessions VALUES(?,?,?,?)",
                 (token_hash(token), user["id"], now, now + SESSION_SECONDS * 1000))
    return {"user": user, "token": token}


def login(path: Path, body: Login) -> Payload:
    with transaction(path) as conn:
        row = conn.execute("SELECT * FROM users WHERE username=?", (body.username.strip(),)).fetchone()
    stored = row["password_hash"] if row else ""
    salt = bytes.fromhex(stored.split("$")[2]) if row else None
    if not hmac.compare_digest(hash_password(body.password, salt), stored):
        raise ServiceError("用户名或密码错误", 401)
    # Recheck after hashing outside the write lock in case an admin changed the account.
    with transaction(path, write=True) as conn:
        current = conn.execute("SELECT * FROM users WHERE id=? AND password_hash=? AND active=1",
                               (row["id"], stored)).fetchone()
        if not current:
            raise ServiceError("账号已停用或密码已更改", 401)
        return issue_session(conn, profile(current))


def session_user(conn: Connection, token: str) -> Optional[Payload]:
    row = conn.execute(
        """SELECT u.* FROM users u JOIN user_sessions s ON u.id=s.user_id
           WHERE s.token_hash=? AND s.expires_at>? AND u.active=1""", (token_hash(token), now_ms())
    ).fetchone()
    return profile(row) if row else None


def logout(path: Path, token: str) -> None:
    with transaction(path, write=True) as conn:
        conn.execute("DELETE FROM user_sessions WHERE token_hash=?", (token_hash(token),))


USER_QUERY = """SELECT u.*, (SELECT COUNT(*) FROM projects p WHERE p.owner_id=u.id) AS n
                FROM users u"""


def details(row: Row) -> Payload:
    return dict(profile(row), projectCount=row["n"])


def list_users(path: Path) -> list[Payload]:
    with transaction(path) as conn:
        return [details(row) for row in conn.execute(USER_QUERY + " ORDER BY u.created_at, u.rowid")]


def create_user(path: Path, body: NewUser, *, register: bool = False) -> Payload:
    username = body.username.strip()
    if not username:
        raise ServiceError("请填写用户名")
    uid = "usr-" + uuid4().hex
    encoded = hash_password(body.password)
    with transaction(path, write=True) as conn:
        if conn.execute("SELECT 1 FROM users WHERE username=?", (username,)).fetchone():
            raise ServiceError("该用户名已被使用", 409)
        insert_user(conn, uid, username, body.displayName.strip(), body.role, encoded)
        if body.role == "user" and body.seedSample:
            project = next(p for p in sample_projects() if p["id"] == "proj-sample-gala")
            project.update(id="proj-" + uuid4().hex, status="preparing")
            save(conn, project, creator=uid)
        initialize_selection(conn, {"id": uid, "role": body.role})
        row = conn.execute(USER_QUERY + " WHERE u.id=?", (uid,)).fetchone()
        return issue_session(conn, profile(row)) if register else details(row)


def update_user(path: Path, uid: str, body: UpdateUser) -> Payload:
    encoded = hash_password(body.password) if body.password else None
    with transaction(path, write=True) as conn:
        row = conn.execute("SELECT * FROM users WHERE id=?", (uid,)).fetchone()
        if not row:
            raise ServiceError("用户不存在", 404)
        name = row["display_name"] if body.displayName is None else body.displayName.strip()
        if not name:
            raise ServiceError("姓名不能为空")
        role = body.role or row["role"]
        active = row["active"] if body.active is None else body.active
        conn.execute(
            "UPDATE users SET display_name=?,role=?,active=?,password_hash=?,updated_at=? WHERE id=?",
            (name, role, active, encoded or row["password_hash"], now_ms(), uid),
        )
        if not conn.execute("SELECT 1 FROM users WHERE role='admin' AND active=1").fetchone():
            raise ServiceError("至少需保留一位启用的管理员", 400)
        if not active or encoded:
            conn.execute("DELETE FROM user_sessions WHERE user_id=?", (uid,))
        if role != row["role"]:
            bump_revision(conn, uid, personal=True)
        return details(conn.execute(USER_QUERY + " WHERE u.id=?", (uid,)).fetchone())
