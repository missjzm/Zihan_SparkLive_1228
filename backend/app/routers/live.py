from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Header, Request, Response
from starlette.concurrency import run_in_threadpool

from ..schemas import Draw, DrawResult, Payload, RollingFrame
from ..services import lottery_service, workspace_service

router = APIRouter()


@router.post("/projects/{project_id}/stages/{stage_uid}/rounds/{round_id}/draw")
async def draw(request: Request, response: Response, project_id: str, stage_uid: str, round_id: str,
               body: Draw, x_source_id: Optional[str] = Header(None)) -> DrawResult:
    state = request.app.state
    result, revision = await run_in_threadpool(lottery_service.draw, state.db, project_id, stage_uid, round_id, body)
    response.headers["X-Workspace-Revision"] = revision
    state.hub.updated(project_id, "draw", x_source_id)
    frame = state.hub.frames.get(project_id)
    if frame and frame["isRolling"] and frame["stageUid"] == stage_uid and frame["roundId"] == round_id:
        state.hub.rolling({**frame, "isRolling": False})
    return result


@router.get("/projects/{project_id}/draw-logs")
def logs(request: Request, project_id: str) -> list[Payload]:
    return lottery_service.logs(request.app.state.db, project_id)


@router.post("/realtime/rolling-frame")
async def rolling(request: Request, body: RollingFrame) -> Payload:
    request.app.state.hub.rolling(body.model_dump(exclude_none=True))
    return {"ok": True}


@router.get("/realtime/snapshot")
async def snapshot(request: Request, project_id: str) -> Payload:
    state = request.app.state
    project = await run_in_threadpool(workspace_service.get_project, state.db, project_id)
    return {"project": project, "rollingFrame": state.hub.frames.get(project_id)}
