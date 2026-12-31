from __future__ import annotations

from typing import Optional

from fastapi import Depends, Request

from .db import transaction
from .schemas import Payload
from .services.auth_service import session_user
from .services.project_store import ServiceError, require_project

COOKIE = "sparklive_session"


def request_token(request: Request) -> str:
    header = request.headers.get("authorization", "")
    scheme, _, value = header.partition(" ")
    if scheme.lower() == "bearer":
        return value.strip()
    return request.cookies.get(COOKIE, "")


def optional_user(request: Request) -> Optional[Payload]:
    token = request_token(request)
    if not token:
        return None
    with transaction(request.app.state.db) as conn:
        return session_user(conn, token)


def current_user(request: Request, user: Optional[Payload] = Depends(optional_user)) -> Payload:
    if not user:
        raise ServiceError("请先登录，或重新登录已过期的账号", 401)
    expected = request.headers.get("X-Studio-Account")
    if expected and expected != user["id"] + "/" + user["role"]:
        raise ServiceError("当前账号或权限已变更，请重新登录", 401)
    return user


def admin_user(user: Payload = Depends(current_user)) -> Payload:
    if user["role"] != "admin":
        raise ServiceError("仅管理员可以管理账号", 403)
    return user


def project_user(request: Request, project_id: str, user: Payload = Depends(current_user)) -> Payload:
    with transaction(request.app.state.db) as conn:
        require_project(conn, project_id, user)
    return user
