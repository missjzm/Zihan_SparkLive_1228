from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response

from ..deps import COOKIE, admin_user, current_user, request_token
from ..schemas import Payload
from ..services import auth_service as service

router = APIRouter(prefix="/auth")
admin_only = [Depends(admin_user)]


def signed_in(request: Request, response: Response, result: Payload) -> Payload:
    response.set_cookie(COOKIE, result["token"], max_age=service.SESSION_SECONDS,
                        httponly=True, samesite="lax", path="/", secure=request.url.scheme == "https")
    response.headers["Cache-Control"] = "no-store"
    return result


@router.post("/login")
def login(request: Request, response: Response, body: service.Login) -> Payload:
    return signed_in(request, response, service.login(request.app.state.db, body))


@router.post("/register", status_code=201)
def register(request: Request, response: Response, body: service.Registration) -> Payload:
    account = service.NewUser(**body.model_dump(), role="user")
    return signed_in(request, response, service.create_user(request.app.state.db, account, register=True))


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response) -> None:
    service.logout(request.app.state.db, request_token(request))
    response.delete_cookie(COOKIE, path="/", httponly=True, samesite="lax")


@router.get("/me")
def me(user: Payload = Depends(current_user)) -> Payload:
    return user


@router.get("/users", dependencies=admin_only)
def users(request: Request) -> list[Payload]:
    return service.list_users(request.app.state.db)


@router.post("/users", status_code=201, dependencies=admin_only)
def create(request: Request, body: service.NewUser) -> Payload:
    return service.create_user(request.app.state.db, body)


@router.patch("/users/{user_id}", dependencies=admin_only)
def update(request: Request, user_id: str, body: service.UpdateUser) -> Payload:
    return service.update_user(request.app.state.db, user_id, body)
