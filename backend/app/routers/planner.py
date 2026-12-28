from __future__ import annotations

from fastapi import APIRouter, Request

from ..schemas import GeneratedEventPlan, StructuredAiInput
from ..services.planner_service import generate

router = APIRouter()


@router.post("/ai-planner/generate")
def plan(request: Request, body: StructuredAiInput) -> GeneratedEventPlan:
    return generate(body, request.app.state.settings.planner_engine)
