from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse

router = APIRouter(prefix="/realtime")


@router.get("/stream")
async def stream(request: Request, project_id: Optional[str] = None) -> StreamingResponse:
    return StreamingResponse(
        request.app.state.hub.stream(project_id), media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
