from __future__ import annotations

from typing import Literal, Optional

from fastapi import APIRouter, Depends, Query, Request, Response
from starlette.concurrency import run_in_threadpool

from ..deps import current_user, optional_user, project_user
from ..schemas import Payload
from ..services.danmaku_service import Action, DanmakuService, Moderation, Submission

router = APIRouter(prefix="/projects/{project_id}/danmaku")


def broadcast(request: Request, pid: str, event: Payload) -> None:
    request.app.state.hub.publish({
        **event, "projectId": pid, "sourceId": request.headers.get("X-Source-Id"),
    }, pid)


@router.get("")
def messages(request: Request, project_id: str,
             status: Literal["approved", "pending", "all"] = "approved",
             limit: int = Query(80, ge=1), user: Optional[Payload] = Depends(optional_user)) -> Payload:
    if status != "approved":
        user = current_user(request, user)
    return request.app.state.danmaku.list_messages(project_id, status, limit, user)


@router.get("/moderation")
def moderation(request: Request, project_id: str, limit: int = Query(200, ge=1),
               user: Payload = Depends(project_user)) -> Payload:
    return request.app.state.danmaku.list_messages(project_id, "all", limit, user)


@router.post("", status_code=201)
async def send(request: Request, project_id: str, body: Submission,
               user: Optional[Payload] = Depends(optional_user)) -> Payload:
    result = await run_in_threadpool(request.app.state.danmaku.submit, project_id, body, user)
    approved = result["message"]["status"] == "approved"
    broadcast(request, project_id, {"type": "DANMAKU_NEW" if approved else "DANMAKU_PENDING",
                                    "message": result["message"]})
    return result


@router.post("/{message_id}/moderate")
async def moderate(request: Request, project_id: str, message_id: str, body: Moderation,
                   user: Payload = Depends(project_user)) -> Payload:
    return await apply_action(request, project_id, message_id, body.action, user)


@router.post("/{message_id}/{action}")
async def apply_action(request: Request, project_id: str, message_id: str, action: Action,
                       user: Payload = Depends(project_user)) -> Payload:
    service: DanmakuService = request.app.state.danmaku
    event = await run_in_threadpool(service.moderate, project_id, message_id, action, user)
    broadcast(request, project_id, {**event, "action": action})
    return event


@router.delete("/{message_id}", status_code=204)
async def delete_message(request: Request, project_id: str, message_id: str,
                         user: Payload = Depends(project_user)) -> Response:
    await apply_action(request, project_id, message_id, "delete", user)
    return Response(status_code=204)


@router.delete("", status_code=204)
async def clear(request: Request, project_id: str, user: Payload = Depends(project_user)) -> Response:
    await run_in_threadpool(request.app.state.danmaku.clear, project_id, user)
    broadcast(request, project_id, {"type": "DANMAKU_CLEARED"})
    return Response(status_code=204)
