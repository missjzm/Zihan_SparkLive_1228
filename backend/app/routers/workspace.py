from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Header, Request, Response
from starlette.concurrency import run_in_threadpool

from ..services.join_service import join_info
from ..schemas import Active, Payload, Project, Workspace
from ..services import workspace_service as service

router = APIRouter()


@router.get("/workspace", response_model=Workspace)
def read_workspace(request: Request, response: Response) -> Payload:
    data, revision = service.workspace(request.app.state.db)
    response.headers["X-Workspace-Revision"] = revision
    return data


@router.put("/workspace", response_model=Workspace)
async def put_workspace(request: Request, response: Response, body: Workspace,
                        x_workspace_revision: Optional[str] = Header(None),
                        x_source_id: Optional[str] = Header(None)) -> Payload:
    state = request.app.state
    data, revision, changed = await run_in_threadpool(
        service.replace, state.db, body, x_workspace_revision
    )
    response.headers["X-Workspace-Revision"] = revision
    for pid in changed or [body.activeId]:
        state.hub.updated(pid, "workspace", x_source_id)
    return data


@router.post("/workspace/active", response_model=Active)
async def activate(request: Request, response: Response, body: Active,
                   x_workspace_revision: Optional[str] = Header(None),
                   x_source_id: Optional[str] = Header(None)) -> Payload:
    state = request.app.state
    revision, changed = await run_in_threadpool(service.activate, state.db, body.activeId, x_workspace_revision)
    response.headers["X-Workspace-Revision"] = revision
    if changed:
        state.hub.updated(body.activeId, "active", x_source_id)
    return {"activeId": body.activeId}


@router.get("/projects/{project_id}", response_model=Project)
def read_project(request: Request, project_id: str, view: Optional[str] = None) -> Payload:
    project = service.get_project(request.app.state.db, project_id)
    return join_info(project) if view == "join" else project


@router.post("/projects", status_code=201, response_model=Project)
async def create(request: Request, body: Project) -> Payload:
    state = request.app.state
    project, _ = await run_in_threadpool(service.write_project, state.db, body.model_dump())
    state.hub.updated(body.id, "create")
    return project


@router.put("/projects/{project_id}", response_model=Project)
async def update(request: Request, response: Response, project_id: str, body: Project,
                 x_workspace_revision: Optional[str] = Header(None),
                 x_source_id: Optional[str] = Header(None)) -> Payload:
    state = request.app.state
    project, revision = await run_in_threadpool(
        service.write_project, state.db, body.model_dump(), project_id, x_workspace_revision
    )
    response.headers["X-Workspace-Revision"] = revision
    state.hub.updated(project_id, "update", x_source_id)
    return project


@router.delete("/projects/{project_id}", status_code=204)
async def delete(request: Request, project_id: str) -> Response:
    state = request.app.state
    await run_in_threadpool(service.delete_project, state.db, project_id)
    state.hub.frames.pop(project_id, None)
    state.hub.updated(project_id, "delete")
    return Response(status_code=204)
