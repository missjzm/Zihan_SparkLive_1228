from __future__ import annotations

import asyncio
from typing import Optional

from fastapi import APIRouter, Depends, FastAPI, Request, Response
from starlette.concurrency import run_in_threadpool

from ..deps import project_user
from ..schemas import Payload
from ..services import race_service
from ..services.race_service import FINISHED, TICK_MS, Action, RaceService, Scope, Shake
from ..services.project_store import ServiceError

router = APIRouter(prefix="/projects/{project_id}")


def broadcast(app: FastAPI, pid: str, event: Payload, source: Optional[str] = None) -> None:
    hub = app.state.hub
    hub.publish({**event, "projectId": pid, "sourceId": source}, pid)
    if event["type"] == "RACE_STATE":
        hub.updated(pid, "race", source)


async def finish_at(app: FastAPI, pid: str, uid: str, deadline: int) -> None:
    try:
        while deadline > race_service.now_ms():
            await asyncio.sleep((deadline - race_service.now_ms()) / 1000)
        event = await run_in_threadpool(app.state.race.expire, pid, uid, deadline)
        if event:
            broadcast(app, pid, event)
    except ServiceError as exc:
        if exc.status != 404:  # Project or stage removed during the race.
            raise
    finally:
        if app.state.race_tasks.get((pid, uid)) is asyncio.current_task():
            app.state.race_tasks.pop((pid, uid))


async def flush_later(app: FastAPI, scope: Scope, go_at: int) -> None:
    try:
        await asyncio.sleep(TICK_MS / 1000)
        event = await run_in_threadpool(app.state.race.flush_tick, scope, go_at)
        if event:
            broadcast(app, scope[0], event)
    except ServiceError as exc:
        if exc.status != 404:
            raise
    finally:
        if app.state.race_pending.get(scope) is asyncio.current_task():
            app.state.race_pending.pop(scope)


def cancel_pending(app: FastAPI, scope: Scope) -> None:
    task = app.state.race_pending.pop(scope, None)
    if task:
        task.cancel()


def schedule(app: FastAPI, pid: str, uid: str, deadline: Optional[int]) -> None:
    cancel_pending(app, (pid, uid))
    previous = app.state.race_tasks.pop((pid, uid), None)
    if previous:
        previous.cancel()
    if deadline is not None:
        app.state.race_tasks[pid, uid] = asyncio.create_task(finish_at(app, pid, uid, deadline))


@router.get("/race/active")
def active(request: Request, project_id: str, sender_id: str = "") -> Payload:
    return request.app.state.race.read(project_id, None, sender_id)


@router.get("/stages/{stage_uid}/race")
@router.get("/race/{stage_uid}")
def stage(request: Request, project_id: str, stage_uid: str, sender_id: str = "") -> Payload:
    return request.app.state.race.read(project_id, stage_uid, sender_id)


@router.post("/stages/{stage_uid}/race/shake")
@router.post("/race/{stage_uid}/shake")
async def shake(request: Request, project_id: str, stage_uid: str, body: Shake) -> Payload:
    service: RaceService = request.app.state.race
    result, event = await run_in_threadpool(service.shake, project_id, stage_uid, body)
    scope = project_id, stage_uid
    pending = request.app.state.race_pending
    if event:
        cancel_pending(request.app, scope)
        broadcast(request.app, project_id, event, request.headers.get("X-Source-Id"))
    elif result and result["acceptedDelta"] and scope not in pending:
        pending[scope] = asyncio.create_task(flush_later(request.app, scope, result["goAt"]))
    if result is None:
        raise ServiceError(FINISHED)
    return result


@router.post("/stages/{stage_uid}/race/{action}")
@router.post("/race/{stage_uid}/{action}")
async def control(request: Request, response: Response, project_id: str, stage_uid: str,
                  action: Action, user: Payload = Depends(project_user)) -> Payload:
    service: RaceService = request.app.state.race
    result, revision, changed = await run_in_threadpool(service.control, project_id, stage_uid, action, user)
    response.headers["X-Workspace-Revision"] = revision
    if changed:
        schedule(request.app, project_id, stage_uid, result["raceState"].get("endsAt") if action == "start" else None)
        event = {"type": "RACE_STATE", **result["snapshot"]}
        broadcast(request.app, project_id, event, request.headers.get("X-Source-Id"))
    return result
