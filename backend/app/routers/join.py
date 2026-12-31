from __future__ import annotations

from fastapi import APIRouter, Request
from starlette.concurrency import run_in_threadpool

from ..schemas import Join, Joined
from ..services.join_service import join

router = APIRouter()


@router.post("/projects/{project_id}/join/verify")
@router.post("/projects/{project_id}/join")
async def participate(request: Request, project_id: str, body: Join) -> Joined:
    state = request.app.state
    result = await run_in_threadpool(join, state.db, project_id, body)
    if body.mode != "excel":
        state.hub.updated(project_id, "join")
    return result
