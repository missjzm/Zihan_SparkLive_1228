from __future__ import annotations

import hashlib
import json
import sqlite3
from pathlib import Path
from typing import Iterator
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.db import transaction
from app.main import create_app
from app.services.workspace_service import prepare

ADMIN = {"username": "admin", "password": "SparkAdmin2027!"}
USER = {"username": "sparkuser", "password": "SparkUser2027!"}
NEW = {"username": "spring", "password": "spring-test", "displayName": "春季活动"}
GALA = "proj-sample-gala"
TEAM = "proj-sample-team"
SUMMIT = "proj-sample-summit"
PROJECT = "/api/projects/"
WS = "/api/workspace"
USERS = "/api/auth/users"
LOGIN = "/api/auth/login"
ME = "/api/auth/me"
REGISTER = "/api/auth/register"
REV = "X-Workspace-Revision"
EVENTS = "/api/realtime/events"


@pytest.fixture
def api(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.delenv("SPARKLIVE_ADMIN_PASSWORD", raising=False)
    monkeypatch.delenv("SPARKLIVE_USER_PASSWORD", raising=False)
    with TestClient(create_app(Settings(db_path=tmp_path / "stage.db", static_dir=tmp_path))) as client:
        yield client


def login(client: TestClient, data: dict) -> dict:
    response = client.post(LOGIN, json=data)
    assert response.is_success, response.text
    return {"Authorization": "Bearer " + response.json()["token"]}


def test_seed_sessions_and_password_format(api):
    for data, role in [(ADMIN, "admin"), (USER, "user")]:
        response = api.post(LOGIN, json=data)
        token = response.json()["token"]
        cookie = response.headers["set-cookie"].lower()
        assert all(key in cookie for key in ("httponly", "path=/", "samesite=lax", "max-age=1209600"))
        assert api.cookies.get("sparklive_session") == token
        me = api.get(ME).json()
        assert me == response.json()["user"] and me["role"] == role
        assert "password" not in str(me).lower()
        with transaction(api.app.state.db) as conn:
            row = conn.execute("SELECT * FROM user_sessions WHERE user_id=?", (me["id"],)).fetchone()
            assert row["token_hash"] == hashlib.sha256(token.encode()).hexdigest()
            assert row["expires_at"] - row["created_at"] == 1209600000
            stored = conn.execute("SELECT password_hash FROM users WHERE id=?", (me["id"],)).fetchone()[0]
            algorithm, rounds, salt, digest = stored.split("$")
            assert (algorithm, rounds, len(salt)) == ("pbkdf2_sha256", "200000", 32)
            assert digest == hashlib.pbkdf2_hmac("sha256", data["password"].encode(),
                                                bytes.fromhex(salt), 200000).hex()
        api.cookies.clear()
        bearer = {"Authorization": "Bearer " + token}
        assert api.get(ME, headers=bearer).json() == me
        assert api.post("/api/auth/logout", headers=bearer).is_success
        assert api.get(ME, headers=bearer).status_code == 401
    login(api, USER)
    assert api.post("/api/auth/logout").is_success
    assert not api.cookies.get("sparklive_session")
    assert api.get(ME).status_code == 401
    assert api.post("/api/auth/logout").is_success


def test_expired_and_wrong_password(api):
    assert api.post(LOGIN, json=dict(ADMIN, password="wrong")).status_code == 401
    assert api.post(LOGIN, json=NEW).status_code == 401
    bearer = login(api, ADMIN)
    with transaction(api.app.state.db, write=True) as conn:
        conn.execute("UPDATE user_sessions SET expires_at=0")
    assert api.get(ME).status_code == api.get(WS, headers=bearer).status_code == 401


def protected_requests(pid):
    url = PROJECT + pid
    frame = dict(projectId=pid, stageUid="s", roundId="r", isRolling=True, rollTick=1)
    return [
        ("GET", url, None), ("PUT", url, {"id": pid, "title": "改名"}), ("DELETE", url, None),
        ("POST", "/api/projects", {"id": pid, "title": "覆盖"}),
        ("POST", WS + "/active", {"activeId": pid}),
        ("POST", url + "/stages/s/rounds/r/draw", {"targetCount": 2}),
        ("GET", url + "/draw-logs", None), ("GET", url + "/roster/export", None),
        ("POST", url + "/roster/import", None),
        ("GET", url + "/danmaku/moderation", None), ("GET", url + "/danmaku?status=pending", None),
        ("GET", url + "/danmaku?status=all", None), ("DELETE", url + "/danmaku", None),
        ("POST", url + "/danmaku/m/moderate", {"action": "approve"}),
        ("POST", url + "/danmaku/m/mute", None), ("DELETE", url + "/danmaku/m", None),
        ("POST", url + "/stages/g/guess/start", None), ("POST", url + "/guess/g/reset", None),
        ("POST", url + "/stages/r/race/start", None), ("POST", url + "/race/r/finish", None),
        ("POST", "/api/realtime/rolling-frame", frame),
        ("GET", "/api/realtime/snapshot?project_id=" + pid, None),
        ("GET", EVENTS + "?channel=moderator&project_id=" + pid, None),
        ("GET", "/api/realtime/stream?channel=workspace&project_id=" + pid, None),
        ("GET", USERS, None), ("POST", USERS, NEW), ("PATCH", USERS + "/usr-admin", {"active": False}),
    ]


def test_anonymous_and_cross_owner_denied(api):
    assert api.get("/api/health").is_success
    assert api.get(WS).status_code == api.put(WS, json={}).status_code == 401
    assert api.get("/api/roster/template").status_code == 401
    assert api.get(EVENTS + "?channel=workspace").status_code == 401
    for expected in (401, 403):
        if expected == 403:
            login(api, USER)
        for method, path, body in protected_requests(SUMMIT):
            response = api.request(method, path, json=body)
            assert response.status_code == expected, (path, response.text)
    host = {"role": "host", "content": "公告"}
    assert api.post(PROJECT + SUMMIT + "/danmaku", json=host).status_code == 403


def test_public_join_display_and_messages(api):
    login(api, USER)
    url = PROJECT + GALA
    project = api.get(url).json()
    cfg = dict(authMode="password", authPassword="private-pass")
    project["roster"].update(joinMode="wechat", scanJoinConfig=cfg, eventJoinCode="private-code")
    project["stages"].insert(0, {"moduleId": "danmaku", "enabled": True,
                                 "settings": {"danmakuAuditMode": "manual"}})
    assert api.put(url, json=project).is_success
    api.cookies.clear()
    assert api.get(url + "?view=join").json()["authMode"] == "password"
    screen = api.get(url + "?view=display").json()
    assert screen["screens"] and screen["liveState"] and screen["roster"]["members"]
    for key in ("authPassword", "private-pass", "private-code", "guessTargetNumber", "lockedTarget", "ownerId"):
        assert key not in str(screen)
    assert "phone" not in screen["roster"]["members"][0]["values"]
    assert api.get(url + "?view=other").status_code == 401
    body = {"mode": "wechat", "nickname": "观众"}
    assert api.post(url + "/join/verify", json=body).status_code == 400
    assert api.post(url + "/join/verify", json=dict(body, authInput="private-pass")).is_success
    msg = dict(content="大家好", role="host", senderId="member")
    path = url + "/danmaku"
    result = api.post(path, json=msg).json()["message"]
    assert result["role"] == "participant" and result["status"] == "pending"
    assert not api.get(path).json()["items"]
    login(api, USER)
    assert api.get(url).json()["roster"]["scanJoinConfig"] == cfg
    assert api.get(path + "/moderation").json()["items"] == [result]
    assert api.post(path + "/" + result["id"] + "/mute").is_success
    api.cookies.clear()
    assert api.post(path, json=msg).status_code == 403


def test_workspace_replacement_and_selection(api):
    admin = login(api, ADMIN)
    before = api.get(PROJECT + SUMMIT).json()
    assert before["ownerId"] == "usr-admin"
    assert len(api.get(WS).json()["projects"]) == 3
    assert api.post(WS + "/active", json={"activeId": SUMMIT}).is_success
    login(api, USER)
    res = api.get(WS)
    data = res.json()
    assert {p["id"] for p in data["projects"]} == {GALA, TEAM}
    assert all(p["ownerId"] == "usr-sparkuser" for p in data["projects"])
    assert api.post(WS + "/active", json={"activeId": TEAM}).is_success
    assert api.get(WS, headers=admin).json()["activeId"] == SUMMIT
    assert api.get(WS).json()["activeId"] == TEAM
    assert api.put(WS, json=dict(data, projects=[before])).status_code == 403
    assert api.put(WS, json=dict(data, activeId=SUMMIT)).status_code == 403
    assert api.get(WS).json()["projects"] == data["projects"]
    old = dict(data["projects"][0], title="春晚", ownerId="usr-admin")
    new = dict(old, id="my-event")
    payload = {"projects": [old, new], "activeId": new["id"]}
    response = api.put(WS, json=payload)
    assert response.is_success
    assert {p["id"] for p in response.json()["projects"]} == {old["id"], new["id"]}
    assert all(p["ownerId"] == "usr-sparkuser" for p in response.json()["projects"])
    assert api.get(PROJECT + old["id"]).json()["title"] == "春晚"
    assert api.get(PROJECT + SUMMIT, headers=admin).json() == before
    assert api.put(WS, json={"activeId": "", "projects": []}).is_success
    assert api.get(WS, headers=admin).json() == {"activeId": SUMMIT, "projects": [before]}


def test_registration_private_template_and_independent_revisions(api):
    login(api, USER)
    project = api.get(PROJECT + GALA).json()
    project["title"] = "仅本人可见"
    assert api.put(PROJECT + GALA, json=project).is_success
    user = api.get(WS)
    cookie = api.cookies.get("sparklive_session")
    invalid = api.post(REGISTER, json=dict(NEW, password="12345"))
    assert invalid.status_code == 422 and "12345" not in invalid.text
    response = api.post(REGISTER, json=dict(NEW, role="admin", seedSample=False))
    me = api.get(ME).json()
    assert me == response.json()["user"] and me["role"] == "user"
    assert api.post(REGISTER, json=NEW).status_code == 409
    data = api.get(WS).json()
    clone, = data["projects"]
    assert clone["id"] == data["activeId"] != GALA and clone["ownerId"] == me["id"]
    assert clone["title"] != project["title"] and clone["stages"]
    assert api.get(PROJECT + GALA).status_code == 403
    assert api.put(WS, json=user.json(), headers={"X-Studio-Account": "usr-sparkuser/user"}).status_code == 401
    headers = {"Authorization": "Bearer " + cookie, REV: user.headers[REV]}
    assert api.put(WS, headers=headers, json=user.json()).is_success


def test_account_management_and_session_revocation(api):
    admin = login(api, ADMIN)
    assert {u["username"]: u["projectCount"] for u in api.get(USERS).json()} == {"admin": 1, "sparkuser": 2}
    assert api.patch(USERS + "/usr-admin", json={"active": False}).status_code == 400
    assert api.patch(USERS + "/usr-admin", json={"role": "user"}).status_code == 400
    created = api.post(USERS, json=NEW).json()
    assert created["projectCount"] == 1 and created["active"]
    endpoint = USERS + "/" + created["id"]
    old = login(api, NEW)
    changed = api.patch(endpoint, headers=admin, json={"role": "admin", "displayName": "新管理员"}).json()
    assert changed["displayName"] == "新管理员" and api.get(USERS).is_success
    assert api.patch(endpoint, headers=admin, json={"password": "updated-pass", "role": "user"}).is_success
    assert api.get(ME, headers=old).status_code == 401
    assert api.post(LOGIN, json=NEW).status_code == 401
    updated = dict(NEW, password="updated-pass")
    first, second = login(api, updated), login(api, updated)
    assert api.patch(endpoint, headers=admin, json={"active": False}).is_success
    assert api.get(WS, headers=first).status_code == api.get(ME, headers=second).status_code == 401
    assert api.post(LOGIN, json=updated).status_code == 401
    assert api.patch(endpoint, headers=admin, json={"active": True}).is_success
    assert api.get(ME, headers=second).status_code == 401
    login(api, updated)
    for role in ("user", "admin"):
        body = dict(NEW, username="new-" + role, seedSample=False, role=role)
        row = api.post(USERS, headers=admin, json=body).json()
        assert row["projectCount"] == 0 and row["role"] == role


def test_sse_access_and_expiry(api):
    async def finite(*args):
        yield "retry: 2000\n\n"

    with patch.object(api.app.state.hub, "stream", side_effect=finite) as stream:
        for query in ("channel=public", "project_id=" + GALA, "project_id=" + GALA + "&channel=display"):
            assert api.get(EVENTS + "?" + query).is_success
            assert stream.call_args.args[1:] == ("public", None)
        login(api, USER)
        assert api.get(EVENTS + "?channel=workspace").is_success
        guard = stream.call_args.args[2]
        assert guard(GALA) and not guard(SUMMIT)
        assert api.get(EVENTS + "?channel=moderator&project_id=" + GALA).is_success
        api.post("/api/auth/logout")
        assert guard(GALA) is None


def test_old_database_upgrade(tmp_path, monkeypatch):
    path = tmp_path / "legacy.db"
    payload = json.dumps({"id": "legacy", "title": "旧活动", "status": "preparing", "extra": [42]})
    row = ("legacy", "旧活动", "preparing", payload, 17, 9000)
    with sqlite3.connect(path) as db:
        db.executescript("""
            CREATE TABLE projects(id TEXT PRIMARY KEY, title TEXT, status TEXT,
                                  payload_json TEXT, version INTEGER, updated_at INTEGER);
            CREATE TABLE workspace_meta(key TEXT PRIMARY KEY, value TEXT);
            INSERT INTO workspace_meta VALUES('schema_version','1'),('active_project_id','legacy');
        """)
        db.execute("INSERT INTO projects VALUES(?,?,?,?,?,?)", row)
    monkeypatch.setenv("SPARKLIVE_ADMIN_PASSWORD", "custom-admin")
    monkeypatch.setenv("SPARKLIVE_USER_PASSWORD", "custom-user")
    prepare(path)
    with transaction(path, write=True) as conn:
        assert tuple(conn.execute("SELECT * FROM projects").fetchone()) == (*row, "usr-admin")
        conn.execute("UPDATE projects SET owner_id='usr-sparkuser'")
    monkeypatch.setenv("SPARKLIVE_ADMIN_PASSWORD", "changed")
    with TestClient(create_app(Settings(db_path=path, static_dir=tmp_path))) as client:
        login(client, dict(ADMIN, password="custom-admin"))
        assert client.get(WS).json()["activeId"] == "legacy"
        login(client, dict(USER, password="custom-user"))
        assert client.get(PROJECT + "legacy").json()["extra"] == [42]
    with transaction(path) as conn:
        assert [tuple(r) for r in conn.execute("SELECT * FROM projects")] == [(*row, "usr-sparkuser")]


def test_public_games(api, monkeypatch):
    from app.services import race_service

    owner = login(api, USER)
    api.cookies.clear()
    url = PROJECT + GALA
    project = api.get(url, headers=owner).json()
    stage = dict(uid="stage", name="游戏", enabled=True, runMode="sequential", settings={})
    project["liveState"]["activeSeqIdx"] = 0
    project["stages"] = [dict(stage, moduleId="number-guess")]
    assert api.put(url, headers=owner, json=project).is_success
    guess = url + "/stages/stage/guess"
    assert api.post(guess + "/start", headers=owner).is_success
    assert api.get(guess).json()["phase"] == "collecting"
    assert "lockedTarget" not in api.get(url + "?view=display").text
    assert api.post(guess + "/submit", json={"senderId": "guest", "value": 88}).is_success
    project["stages"] = [dict(stage, moduleId="shake-horse")]
    assert api.put(url, headers=owner, json=project).is_success
    race = url + "/stages/stage/race"
    assert api.post(race + "/start", headers=owner).is_success
    go = api.get(race).json()["goAt"]
    monkeypatch.setattr(race_service, "now_ms", lambda: go)
    assert api.post(race + "/shake", json={"senderId": "guest", "senderName": "玩家", "delta": 1}).is_success


def test_creation_scopes_and_audit_history(api):
    owner = login(api, USER)
    project = api.get(PROJECT + GALA).json()
    project.update(id="individual", ownerId="usr-admin")
    saved = api.post("/api/projects", json=project).json()
    assert saved["ownerId"] == "usr-sparkuser"
    stage = next(s for s in saved["stages"] if s["moduleId"] == "roll-lottery")
    url = PROJECT + saved["id"]
    draw = url + "/stages/" + stage["uid"] + "/rounds/round-1/draw"
    assert api.post(draw, json={"targetCount": 1}).is_success
    assert api.delete(url, headers=owner).is_success
    assert api.post(REGISTER, json=NEW).is_success
    assert api.post("/api/projects", json=project).status_code == 409
    assert api.get(url + "/draw-logs").status_code == 404


def test_live_private_stream_filters_events_and_disconnects(api):
    from functools import partial
    from app.routers.realtime import permitted

    login(api, USER)
    hub = api.app.state.hub
    guard = partial(permitted, api.app.state.db, api.cookies.get("sparklive_session"))
    stream = hub.stream(None, "workspace", guard)
    assert api.portal.call(stream.__anext__).startswith("retry:")
    api.portal.call(hub.updated, SUMMIT, "update")
    api.portal.call(hub.updated, GALA, "update")
    event = api.portal.call(stream.__anext__)
    assert GALA in event and SUMMIT not in event
    api.post("/api/auth/logout")
    api.portal.call(hub.updated, GALA, "update")
    with pytest.raises(StopAsyncIteration):
        api.portal.call(stream.__anext__)
    assert not hub.listeners
