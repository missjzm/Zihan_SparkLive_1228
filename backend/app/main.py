from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncIterator, Optional

from fastapi import FastAPI, HTTPException, Request
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

from .config import Settings
from .routers import auth, danmaku, guess, health, join, live, planner, race, realtime, red_packet, roster, workspace
from .services.project_store import ServiceError
from .services.realtime_hub import RealtimeHub
from .services.workspace_service import prepare


def mount_frontend(app: FastAPI, root: Path) -> None:
    root = root.resolve()
    index = root / "index.html"
    if not index.is_file():
        return

    @app.get("/{path:path}", include_in_schema=False)
    def frontend(path: str) -> FileResponse:
        target = (root / path).resolve()
        if path.split("/", 1)[0] == "api" or not target.is_relative_to(root):
            raise HTTPException(404)
        if target.is_file():
            return FileResponse(target)
        if path.startswith("assets/"):
            raise HTTPException(404)
        return FileResponse(index)


def create_app(settings: Optional[Settings] = None) -> FastAPI:
    config = settings or Settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        prepare(config.db_path)
        red_packet.restore(app)
        app.state.race_tasks = {}
        app.state.race_pending = {}
        for pid, uid, deadline in app.state.race.deadlines():
            race.schedule(app, pid, uid, deadline)
        try:
            yield
        finally:
            red_packet.shutdown(app)
            for task in [*app.state.race_tasks.values(), *app.state.race_pending.values()]:
                task.cancel()

    api = FastAPI(title="SparkLive", lifespan=lifespan)
    api.state.settings = config
    api.state.db = config.db_path
    api.state.danmaku = danmaku.DanmakuService(config.db_path)
    api.state.guess = guess.GuessService(config.db_path)
    api.state.race = race.RaceService(config.db_path)
    api.state.red_packet = red_packet.RedPacketService(config.db_path)
    api.state.hub = RealtimeHub()
    api.add_middleware(CORSMiddleware, allow_origins=config.cors_origins, allow_methods=["*"],
                       allow_credentials=True, allow_headers=["*"], expose_headers=["X-Workspace-Revision"])

    @api.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
        # Never echo submitted credentials in a validation response.
        if request.url.path.startswith("/api/auth/"):
            short = any(error["type"] == "string_too_short" for error in exc.errors())
            return JSONResponse({"detail": "密码至少需要 6 位" if short else "请检查账号信息"}, status_code=422)
        return await request_validation_exception_handler(request, exc)

    @api.exception_handler(ServiceError)
    async def business_error(request: Request, exc: ServiceError) -> JSONResponse:
        return JSONResponse({"detail": str(exc)}, status_code=exc.status)

    for module in (health, auth, danmaku, guess, race, red_packet, workspace, join, live, roster, realtime, planner):
        api.include_router(module.router, prefix="/api")
    mount_frontend(api, config.static_dir)
    return api


app = create_app()
