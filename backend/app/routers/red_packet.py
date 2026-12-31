from __future__ import annotations

import asyncio
from typing import Optional
from weakref import WeakValueDictionary

from fastapi import APIRouter, Depends, FastAPI, Request, Response
from starlette.concurrency import run_in_threadpool

from ..deps import project_user
from ..schemas import Payload
from ..services import red_packet_service as packets
from ..services.project_store import ServiceError
from ..services.red_packet_service import Action, Control, Grab, RedPacketService, Scope

router = APIRouter(prefix="/projects/{project_id}/stages/{stage_uid}/red-packet")
TICK_MS = 120


def restore(app: FastAPI) -> None:
    app.state.packet_tasks = {}
    app.state.packet_pending = {}
    app.state.packet_ticks = {}
    app.state.packet_locks = WeakValueDictionary()
    for pid, uid, deadline in app.state.red_packet.deadlines():
        schedule(app, (pid, uid), deadline)


def shutdown(app: FastAPI) -> None:
    for task in [*app.state.packet_tasks.values(), *app.state.packet_pending.values()]:
        task.cancel()


def lock(app: FastAPI, scope: Scope) -> asyncio.Lock:
    # Keep commit and notification order identical for simultaneous grabs and controls.
    return app.state.packet_locks.setdefault(scope, asyncio.Lock())


def schedule(app: FastAPI, scope: Scope, deadline: Optional[int]) -> None:
    previous = app.state.packet_tasks.pop(scope, None)
    if previous and previous is not asyncio.current_task():
        previous.cancel()
    if deadline is not None:
        app.state.packet_tasks[scope] = asyncio.create_task(finish_at(app, scope, deadline))


def broadcast(app: FastAPI, scope: Scope, snapshot: Payload, source: Optional[str] = None) -> None:
    pid, _ = scope
    pending = app.state.packet_pending.pop(scope, None)
    if pending:
        pending.cancel()
    app.state.packet_ticks.pop(scope, None)
    schedule(app, scope, snapshot["endsAt"] if snapshot["phase"] == "raining" else None)
    app.state.hub.publish({"type": "REDPACKET_STATE", "projectId": pid, **snapshot}, pid)
    app.state.hub.updated(pid, "red-packet", source)


async def expire(app: FastAPI, scope: Scope, deadline: int) -> Optional[Payload]:
    async with lock(app, scope):
        result = await run_in_threadpool(app.state.red_packet.expire, *scope, deadline)
        if result:
            broadcast(app, scope, result)
        return result


async def finish_at(app: FastAPI, scope: Scope, deadline: int) -> None:
    try:
        while packets.now_ms() <= deadline:
            await asyncio.sleep((deadline + 1 - packets.now_ms()) / 1000)
        await expire(app, scope, deadline)
    except ServiceError as exc:
        if exc.status != 404:
            raise
    finally:
        if app.state.packet_tasks.get(scope) is asyncio.current_task():
            app.state.packet_tasks.pop(scope)


def tick(app: FastAPI, scope: Scope, snapshot: Payload, urgent: bool) -> None:
    pending = app.state.packet_pending.pop(scope, None)
    if pending:
        pending.cancel()
    now = packets.now_ms()
    wait = app.state.packet_ticks.get(scope, now - TICK_MS) + TICK_MS - now
    if wait > 0 and not urgent:
        app.state.packet_pending[scope] = asyncio.get_running_loop().call_later(
            wait / 1000, tick, app, scope, snapshot, True
        )
        return
    app.state.packet_ticks[scope] = now
    app.state.hub.publish({"type": "REDPACKET_TICK", "projectId": scope[0],
                           **snapshot, "serverNow": now}, scope[0])


@router.get("")
async def read(request: Request, project_id: str, stage_uid: str, sender_id: str = "") -> Payload:
    app = request.app
    scope = project_id, stage_uid
    result = await run_in_threadpool(app.state.red_packet.read, *scope, sender_id)
    if result["phase"] == "raining" and result["serverNow"] > result["endsAt"]:
        await expire(app, scope, result["endsAt"])
        result = await run_in_threadpool(app.state.red_packet.read, *scope, sender_id)
    return result


@router.post("/grab")
async def grab(request: Request, project_id: str, stage_uid: str, body: Grab) -> Payload:
    app = request.app
    scope = project_id, stage_uid
    async with lock(app, scope):
        result, snapshot = await run_in_threadpool(app.state.red_packet.grab, *scope, body)
        ended = snapshot["phase"] != "raining"
        if result:
            tick(app, scope, snapshot, ended or result["isLucky"])
        if ended:
            broadcast(app, scope, snapshot)
        if not result:
            raise ServiceError("本轮红包雨已结束")
        return {**result, **snapshot}


@router.post("/{action}")
async def control(request: Request, response: Response, project_id: str, stage_uid: str, action: Action,
                  body: Optional[Control] = None, user: Payload = Depends(project_user)) -> Payload:
    app = request.app
    scope = project_id, stage_uid
    async with lock(app, scope):
        result, revision = await run_in_threadpool(app.state.red_packet.control, *scope, action, body or Control(), user)
        response.headers["X-Workspace-Revision"] = revision
        broadcast(app, scope, result["snapshot"], request.headers.get("X-Source-Id"))
        return result
