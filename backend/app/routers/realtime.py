from __future__ import annotations

from functools import partial
from pathlib import Path
from typing import Literal, Optional

from fastapi import APIRouter, Depends, Request
from fastapi.responses import StreamingResponse

from ..db import transaction
from ..deps import current_user, optional_user, request_token
from ..schemas import Payload
from ..services.auth_service import session_user
from ..services.project_store import ServiceError, can_manage, require_project

router = APIRouter(prefix="/realtime")
Channel = Literal["workspace", "public", "moderator", "all", "display", "audience"]


def permitted(path: Path, token: str, pid: Optional[str]) -> Optional[bool]:
    """None closes a revoked session. False skips another owner's event."""
    with transaction(path) as conn:
        user = session_user(conn, token)
        if not user:
            return None
        if not pid or user["role"] == "admin":
            return True
        row = conn.execute("SELECT owner_id FROM projects WHERE id=?", (pid,)).fetchone()
        return bool(row and can_manage(user, row[0]))


@router.get("/events")
@router.get("/stream")
def stream(request: Request, project_id: Optional[str] = None, channel: Optional[Channel] = None,
           user: Optional[Payload] = Depends(optional_user)) -> StreamingResponse:
    state = request.app.state
    channel = channel or ("public" if project_id else "workspace")
    guard = None
    if channel in ("display", "audience") and not project_id:
        raise ServiceError("请指定活动 ID")
    if channel in ("public", "display", "audience"):
        channel = "public"
    else:
        account = current_user(request, user)
        if project_id:
            with transaction(state.db) as conn:
                require_project(conn, project_id, account)
        guard = partial(permitted, state.db, request_token(request))
    return StreamingResponse(
        state.hub.stream(project_id, channel, guard), media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
