from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncIterator, Optional

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

from .config import Settings
from .routers import danmaku, guess, health, join, live, planner, race, realtime, roster, workspace
from .services.realtime_hub import RealtimeHub
from .services.workspace_service import ServiceError, prepare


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
        app.state.race_tasks = {}
        app.state.race_pending = {}
        for pid, uid, deadline in app.state.race.deadlines():
            race.schedule(app, pid, uid, deadline)
        try:
            yield
        finally:
            for task in [*app.state.race_tasks.values(), *app.state.race_pending.values()]:
                task.cancel()

    api = FastAPI(title="SparkLive", lifespan=lifespan)
    api.state.settings = config
    api.state.db = config.db_path
    api.state.danmaku = danmaku.DanmakuService(config.db_path)
    api.state.guess = guess.GuessService(config.db_path)
    api.state.race = race.RaceService(config.db_path)
    api.state.hub = RealtimeHub()
    api.add_middleware(CORSMiddleware, allow_origins=config.cors_origins, allow_methods=["*"],
                       allow_headers=["*"], expose_headers=["X-Workspace-Revision"])

    @api.exception_handler(ServiceError)
    async def business_error(request: Request, exc: ServiceError) -> JSONResponse:
        return JSONResponse({"detail": str(exc)}, status_code=exc.status)

    for module in (health, danmaku, guess, race, workspace, join, live, roster, realtime, planner):
        api.include_router(module.router, prefix="/api")
    mount_frontend(api, config.static_dir)
    return api


app = create_app()
