from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, Request, Response
from starlette.concurrency import run_in_threadpool

from ..deps import project_user
from ..schemas import Payload
from ..services.guess_service import CLOSED, Action, ControlBody, GuessService, Submission
from ..services.project_store import ServiceError

router = APIRouter(prefix="/projects/{project_id}")


def broadcast(request: Request, pid: str, event: Payload) -> None:
    hub = request.app.state.hub
    source = request.headers.get("X-Source-Id")
    hub.publish({**event, "projectId": pid, "sourceId": source}, pid)
    if event["type"] == "GUESS_STATE":
        hub.updated(pid, "guess", source)


@router.get("/guess/active")
def active(request: Request, project_id: str, sender_id: str = "") -> Payload:
    return request.app.state.guess.read(project_id, None, sender_id)


@router.get("/stages/{stage_uid}/guess")
@router.get("/guess/{stage_uid}")
def stage(request: Request, project_id: str, stage_uid: str, sender_id: str = "",
          view: Literal["stage", "public"] = "public") -> Payload:
    return request.app.state.guess.read(project_id, stage_uid, sender_id, view == "stage")


@router.post("/stages/{stage_uid}/guess/submit", status_code=201)
@router.post("/guess/{stage_uid}/submit", status_code=201)
async def submit(request: Request, project_id: str, stage_uid: str, body: Submission) -> Payload:
    service: GuessService = request.app.state.guess
    result, event = await run_in_threadpool(service.submit, project_id, stage_uid, body)
    broadcast(request, project_id, event)
    if result is None:
        raise ServiceError(CLOSED)
    return result


@router.post("/stages/{stage_uid}/guess/{action}")
@router.post("/guess/{stage_uid}/{action}")
async def control(request: Request, response: Response, project_id: str, stage_uid: str,
                  action: Action, body: ControlBody | None = None,
                  user: Payload = Depends(project_user)) -> Payload:
    service: GuessService = request.app.state.guess
    result, revision, changed = await run_in_threadpool(
        service.control, project_id, stage_uid, action, user, body
    )
    response.headers["X-Workspace-Revision"] = revision
    if changed:
        broadcast(request, project_id, {"type": "GUESS_STATE", **result["snapshot"]})
    return result
