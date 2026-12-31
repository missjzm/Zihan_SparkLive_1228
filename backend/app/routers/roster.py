from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response, UploadFile
from starlette.concurrency import run_in_threadpool

from ..deps import current_user, project_user
from ..schemas import ParsedRosterResult, Payload
from ..services import roster_service as service
from ..services.workspace_service import get_project

router = APIRouter(dependencies=[Depends(current_user)])


def download(data: bytes, name: str) -> Response:
    return Response(data, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": f'attachment; filename="{name}.xlsx"'})


@router.get("/roster/template")
def template() -> Response:
    return download(service.template(), "roster-template")


@router.post("/roster/parse")
def parse(file: UploadFile) -> ParsedRosterResult:
    return service.parse(file.filename or "", file.file.read())


@router.post("/projects/{project_id}/roster/import")
async def import_roster(request: Request, project_id: str, file: UploadFile,
                        user: Payload = Depends(project_user)) -> ParsedRosterResult:
    state = request.app.state
    result = await run_in_threadpool(
        service.import_roster, state.db, project_id, file.filename or "", await file.read(), user
    )
    state.hub.updated(project_id, "roster")
    return result


@router.get("/projects/{project_id}/roster/export")
def export(request: Request, project_id: str, user: Payload = Depends(project_user)) -> Response:
    project = get_project(request.app.state.db, project_id, user)
    return download(service.export(project["roster"]), "roster")
