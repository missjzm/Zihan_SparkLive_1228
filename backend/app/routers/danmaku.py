from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Query, Request, Response
from starlette.concurrency import run_in_threadpool

from ..schemas import Payload
from ..services.danmaku_service import DanmakuService, Moderation, Submission

router = APIRouter(prefix="/projects/{project_id}/danmaku")


def broadcast(request: Request, pid: str, event: Payload) -> None:
    request.app.state.hub.publish({
        **event, "projectId": pid, "sourceId": request.headers.get("X-Source-Id"),
    }, pid)


@router.get("")
def messages(request: Request, project_id: str,
             status: Literal["approved", "pending", "all"] = "approved",
             limit: int = Query(80, ge=1)) -> Payload:
    """Newest first. An older pinned message is also returned separately."""
    return request.app.state.danmaku.list_messages(project_id, status, limit)


@router.post("", status_code=201)
async def send(request: Request, project_id: str, body: Submission) -> Payload:
    result = await run_in_threadpool(request.app.state.danmaku.submit, project_id, body)
    approved = result["message"]["status"] == "approved"
    broadcast(request, project_id, {"type": "DANMAKU_NEW" if approved else "DANMAKU_PENDING",
                                    "message": result["message"]})
    return result


@router.post("/{message_id}/moderate")
async def moderate(request: Request, project_id: str, message_id: str, body: Moderation) -> Payload:
    event = await run_in_threadpool(request.app.state.danmaku.moderate, project_id, message_id, body.action)
    broadcast(request, project_id, {**event, "action": body.action})
    return event


@router.delete("", status_code=204)
async def clear(request: Request, project_id: str) -> Response:
    await run_in_threadpool(request.app.state.danmaku.clear, project_id)
    broadcast(request, project_id, {"type": "DANMAKU_CLEARED"})
    return Response(status_code=204)
