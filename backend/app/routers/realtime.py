from __future__ import annotations

from typing import Literal, Optional

from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse

router = APIRouter(prefix="/realtime")


@router.get("/stream")
async def stream(request: Request, project_id: Optional[str] = None,
                 channel: Literal["workspace", "public", "moderator", "all"] = "all") -> StreamingResponse:
    return StreamingResponse(
        request.app.state.hub.stream(project_id, channel), media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
