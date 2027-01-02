from __future__ import annotations

import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Iterator

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.db import transaction
from app.main import create_app
from .accounts import login_admin
from app.services import guess_service

REV = "X-Workspace-Revision"
FEED = {"id", "senderName", "avatarText", "avatarColor", "createdAt"}


@pytest.fixture
def client(tmp_path: Path) -> Iterator[TestClient]:
    with TestClient(create_app(Settings(db_path=tmp_path / "live.db", static_dir=tmp_path))) as api:
        login_admin(api)
        yield api


@pytest.fixture
def clock(monkeypatch):
    time = [1700000000000]
    monkeypatch.setattr(guess_service, "now_ms", lambda: time[0])
    return time


@pytest.fixture
def path(client):
    project = client.get("/api/workspace").json()["projects"][0]
    project["status"] = "live"
    project["roster"].update(joinMode="wechat", scanJoinConfig={})
    stage = {"uid": "g", "name": "猜幸运数字", "moduleId": "number-guess", "enabled": True,
             "runMode": "sequential", "prizeLevel": "金奖", "quota": 3,
             "settings": {"guessTargetNumber": "42", "countdownSec": 10, "guessMaxDigitsPerPlayer": 2}}
    project["stages"] = [
        dict(stage, uid="off", enabled=False), dict(stage, uid="r", moduleId="roll-lottery"), stage,
        dict(stage, uid="g2", play="现场竞猜", moduleId="custom"),
    ]
    project["liveState"] = {"activeSeqIdx": 2, "rollingWinnersByStage": {}, "guessStateByStage": {}}
    url = "/api/projects/" + project["id"]
    assert client.put(url, json=project).status_code == 200
    return url + "/guess/g"


def send(client, path, sender, value):
    return client.post(path + "/submit", json={"senderId": sender, "senderName": "嘉宾" + sender, "value": value})


def act(client, path, action):
    response = client.post(path + "/" + action, headers={"X-Source-Id": "controller"})
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["guessState"]["submissions"] == []
    workspace = client.get("/api/workspace")
    assert workspace.headers[REV] == response.headers[REV]
    assert workspace.json()["projects"][0]["updatedAt"] == result["updatedAt"]
    return result["snapshot"]


def test_active_and_join(client, path):
    project_url = path.removesuffix("/guess/g")
    active = project_url + "/guess/active"
    assert client.get(project_url + "?view=join").json()["hasNumberGuess"]
    joined = client.post(project_url + "/join", json={"mode": "wechat", "nickname": "小雨"}).json()
    sid = joined["participantId"]
    project = client.get(project_url).json()
    for idx, uid, current in [(2, "g", True), (3, "g2", True), (1, "g", False)]:
        project["liveState"]["activeSeqIdx"] = idx
        client.put(project_url, json=project)
        data = client.get(active).json()
        assert (data["stageUid"], data["isCurrentStage"]) == (uid, current)
        assert data["hasStage"] and data["phase"] == "idle" and "bars" not in data
        assert "targetNumber" not in data and "revealedWinners" not in data
    act(client, path + "2", "start")
    assert send(client, path + "2", sid, 41).status_code == 400
    project = client.get(project_url).json()
    project["liveState"]["activeSeqIdx"] = 3
    client.put(project_url, json=project)
    assert send(client, path + "2", sid, 41).status_code == 201
    assert client.get(active, params={"sender_id": sid}).json()["mySubmissions"] == [41]
    assert client.get(active).json()["mySubmissions"] == []
    project["stages"] = []
    client.put(project_url, json=project)
    assert not client.get(project_url + "?view=join").json()["hasNumberGuess"]
    assert not client.get(active).json()["hasStage"]
    assert client.get(path).status_code == 404


def test_validation_and_rounds(client, path, clock):
    assert send(client, path, "a", 1).status_code == 400
    assert act(client, path, "start")["endsAt"] == clock[0] + 10000
    assert send(client, path, "a", 1.5).status_code == 400
    assert send(client, path, " ", 1).status_code == 400
    invalid = client.post(path + "/submit", content='{"senderId":"a","value":1e999}',
                          headers={"content-type": "application/json"})
    assert invalid.status_code == 400
    assert send(client, path, "a", 5).json()["remainingAttempts"] == 1
    clock[0] += 499
    assert send(client, path, "a", 6).status_code == 429
    clock[0] += 1
    result = send(client, path, "a", 43).json()
    assert result["mySubmissions"] == [5, 43] and result["remainingAttempts"] == 0
    assert send(client, path, "a", 42).status_code == 400
    for sid, value in [("b", 41), ("c", 43), ("d", 42)]:
        assert send(client, path, sid, value).status_code == 201
    state = act(client, path, "close")
    assert state["phase"] == "closed" and "targetNumber" not in state
    assert state["totalSubmissions"] == 5 and state["uniquePlayers"] == 4
    before = client.get("/api/workspace").headers[REV]
    assert act(client, path, "close") == state
    assert client.get("/api/workspace").headers[REV] == before
    assert send(client, path, "e", 42).status_code == 400
    result = act(client, path, "reveal")
    assert result["phase"] == "revealed" and result["targetNumber"] == 42
    winners = result["revealedWinners"]
    assert [(w["participant"]["id"], w["value"], w["gap"]) for w in winners] == [
        ("d", 42, 0), ("a", 43, 1), ("b", 41, 1)]
    assert winners[1]["participant"]["values"] == {"name": "嘉宾a"}
    assert act(client, path, "close") == result
    reset = act(client, path, "reset")
    assert reset["phase"] == "idle" and reset["totalSubmissions"] == 0
    assert "revealedWinners" not in reset and "targetNumber" not in reset
    assert client.get(path + "?sender_id=a").json()["mySubmissions"] == []


def test_expiry_and_ended(client, path, clock):
    clock[0] = act(client, path, "start")["endsAt"]
    events = client.portal.call(client.app.state.hub.subscribe)
    response = send(client, path, "a", 2)
    assert response.status_code == 400 and response.json()["detail"] == "本轮收卷已截止，等待大屏开奖"
    event = events.get_nowait()
    assert event["type"] == "GUESS_STATE" and event["phase"] == "closed"
    assert client.get(path).json()["phase"] == "closed"
    assert act(client, path, "reveal")["revealedWinners"] == []
    act(client, path, "start")
    url = path.removesuffix("/guess/g")
    client.put(url, json={**client.get(url).json(), "status": "ended"})
    assert send(client, path, "a", 2).status_code == 400


@pytest.mark.parametrize("flag,repeat,blocked,expected", [
    ("globalNoRepeat", True, "a", ["b"]), ("noRepeat", True, "a", ["b"]),
    ("globalNoRepeat", False, "a", ["a", "b"]), ("globalNoRepeat", True, "ab", []),
])
def test_exclusions_and_decimals(client, path, flag, repeat, blocked, expected):
    url = path.removesuffix("/guess/g")
    project = client.get(url).json()
    project[flag] = repeat
    project["stages"][2]["settings"].update(guessAllowDecimal=True, guessTargetNumber="1.1")
    project["liveState"]["rollingWinnersByStage"]["r"] = {"r1": [{"id": s} for s in blocked]}
    client.put(url, json=project)
    act(client, path, "start")
    assert send(client, path, "a", 1.2).status_code == 201
    assert send(client, path, "b", 1.3).status_code == 201
    act(client, path, "close")
    winners = act(client, path, "reveal")["revealedWinners"]
    assert [w["participant"]["id"] for w in winners] == expected
    if expected:
        assert winners[-1]["gap"] == 0.2


def test_sse_privacy_bars_and_delete(client, path):
    subscribe = client.app.state.hub.subscribe
    public, all_events, workspace, mod = [
        client.portal.call(subscribe, None, channel) for channel in ("public", "all", "workspace", "moderator")]
    act(client, path, "start")
    state = public.get_nowait()
    assert state == all_events.get_nowait() and state["type"] == "GUESS_STATE"
    assert state["sourceId"] == "controller" and "targetNumber" not in state
    update = public.get_nowait()
    assert update["type"] == "PROJECT_UPDATED" and update["source"] == "guess"
    assert workspace.get_nowait() == all_events.get_nowait() == update
    before = client.get("/api/workspace")
    for i in range(23):
        response = send(client, path, str(i), i + 31)
        event = public.get_nowait()
        assert event == all_events.get_nowait() and event["type"] == "GUESS_SUBMISSION"
        assert event["totalSubmissions"] == event["uniquePlayers"] == i + 1
        assert set(event["submission"]) == FEED | {"proximity"}
        assert event["submission"]["id"] == response.json()["submission"]["id"]
        assert 0 <= event["submission"]["proximity"] <= 1
        assert not {"value", "gap", "targetNumber", "mySubmissions"} & event.keys()
    assert workspace.empty() and public.empty() and mod.empty()
    after = client.get("/api/workspace")
    assert before.json() == after.json() and before.headers[REV] == after.headers[REV]
    for view, limit in [("stage", 20), ("public", 15)]:
        data = client.get(path + "?sender_id=4&view=" + view).json()
        assert data["mySubmissions"] == [35] and len(data["recentFeed"]) == limit
        assert all(set(item) == FEED for item in data["recentFeed"])
        assert "targetNumber" not in data and "revealedWinners" not in data
        assert data["recentFeed"][0]["senderName"] == "嘉宾22"
        assert ("bars" in data) == (view == "stage")
    bars = event["bars"]
    assert len(bars) == 13 and bars[6] == 100 and bars[:6] == bars[:6:-1] and max(bars[:6]) > 0
    act(client, path, "close")
    assert public.get_nowait()["phase"] == "closed"
    public.get_nowait()
    winners = act(client, path, "reveal")["revealedWinners"]
    event = public.get_nowait()
    assert event["targetNumber"] == 42 and event["revealedWinners"] == winners
    assert client.delete(path.removesuffix("/guess/g")).status_code == 204
    with transaction(client.app.state.db) as conn:
        assert conn.execute("SELECT count(*) FROM guess_submissions").fetchone()[0] == 0


def test_simultaneous_clicks_and_restart(client, path, clock):
    act(client, path, "start")
    with ThreadPoolExecutor(max_workers=4) as pool:
        statuses = list(pool.map(lambda i: send(client, path, "a", i).status_code, range(4)))
    assert sorted(statuses) == [201, 429, 429, 429]
    assert act(client, path, "start")["totalSubmissions"] == 0
    assert send(client, path, "a", 1).status_code == 201


def test_public_stream_frames(client, path):
    hub = client.app.state.hub
    stream = hub.stream(path.split("/")[3], "public")

    def read():
        return client.portal.call(stream.__anext__)

    assert read().startswith("retry:")
    try:
        act(client, path, "start")
        assert json.loads(read().removeprefix("data: "))["phase"] == "collecting"
        assert json.loads(read().removeprefix("data: "))["source"] == "guess"
        assert send(client, path, "s", 123).status_code == 201
        message = json.loads(read().removeprefix("data: "))
        assert message["type"] == "GUESS_SUBMISSION"
        assert set(message["submission"]) == FEED | {"proximity"}
    finally:
        client.portal.call(stream.aclose)


def test_guess_to_guess_exclusion_and_scope(client, path):
    url = path.removesuffix("/guess/g")
    project = client.get(url).json()
    project["noRepeat"] = True
    project["stages"][2]["quota"] = 1
    client.put(url, json=project)
    for index, stage_path in enumerate((path, path + "2"), 2):
        project = client.get(url).json()
        project["liveState"]["activeSeqIdx"] = index
        client.put(url, json=project)
        act(client, stage_path, "start")
        assert send(client, stage_path, "a", 42).status_code == 201
        assert send(client, stage_path, "b", 40).status_code == 201
        act(client, stage_path, "close")
        winners = act(client, stage_path, "reveal")["revealedWinners"]
        assert [w["participant"]["id"] for w in winners] == (["a"] if stage_path == path else ["b"])
    act(client, path + "2", "reset")
    data = client.get(path + "?sender_id=a").json()
    assert data["phase"] == "revealed" and data["totalSubmissions"] == 2
    assert data["mySubmissions"] == [42] and data["revealedWinners"][0]["participant"]["id"] == "a"


def test_locked_target_and_clock(client, path, clock):
    url = path.removesuffix("/guess/g")

    def configure(value):
        project = client.get(url).json()
        project["stages"][2]["settings"]["guessTargetNumber"] = value
        assert client.put(url, json=project).is_success

    for invalid in ("", "NaN", "abc", None, False):
        configure(invalid)
        idle = client.get(path + "?view=stage").json()
        assert idle["phase"] == "idle" and idle["serverNow"] == clock[0]
        assert client.post(path + "/start").status_code == 400
    configure("42.5")
    start = act(client, path, "start")
    assert "lockedTarget" not in start
    assert client.get(url).json()["liveState"]["guessStateByStage"]["g"]["lockedTarget"] == 42.5
    assert send(client, path, "a", 40).is_success
    configure("99")
    assert send(client, path, "b", 42).is_success
    act(client, path, "close")
    configure("")
    result = act(client, path, "reveal")
    assert [(w["value"], w["gap"]) for w in result["revealedWinners"]] == [(42, 0.5), (40, 2.5)]
    configure("17")
    assert client.get(path).json()["targetNumber"] == 42.5


def test_switched_stage_rejects_guess(client, path):
    act(client, path, "start")
    url = path.removesuffix("/guess/g")
    project = client.get(url).json()
    project["liveState"]["activeSeqIdx"] = 1
    client.put(url, json=project)
    assert send(client, path, "a", 42).status_code == 400
    assert client.get(path).json()["totalSubmissions"] == 0


def test_live_target_mode_during_and_after_round(client, path, clock):
    url = path.removesuffix("/guess/g")
    project = client.get(url).json()
    project["stages"][2]["settings"].update(
        guessTargetMode="live", guessTargetNumber="", guessAllowDecimal=False
    )
    assert client.put(url, json=project).is_success

    # 1. Start without any preset target number
    started = act(client, path, "start")
    assert started["targetMode"] == "live" and started["hasTargetNumber"] is False
    assert "targetNumber" not in started
    assert send(client, path, "a", 10).status_code == 201
    assert send(client, path, "b", 52).status_code == 201

    # 2. Reject decimal target when allowDecimal is False
    bad = client.post(path + "/target", json={"targetNumber": "50.5"})
    assert bad.status_code == 400

    # 3. Admin locks target mid-game (collecting phase) -> recomputes existing gaps & never leaks target
    locked = client.post(path + "/target", json={"targetNumber": "50"})
    assert locked.status_code == 200
    snap = locked.json()["snapshot"]
    assert snap["phase"] == "collecting" and snap["hasTargetNumber"] is True
    assert "targetNumber" not in snap
    assert send(client, path, "c", 49).status_code == 201

    act(client, path, "close")
    revealed = act(client, path, "reveal")
    assert revealed["targetNumber"] == 50
    assert [(w["participant"]["id"], w["value"], w["gap"]) for w in revealed["revealedWinners"]] == [
        ("c", 49, 1), ("b", 52, 2), ("a", 10, 40)
    ]

    # 4. Second round: do NOT set target during collecting, close first, then reveal requires target
    act(client, path, "reset")
    started2 = act(client, path, "start")
    assert started2["hasTargetNumber"] is False
    assert send(client, path, "a", 100).status_code == 201
    assert send(client, path, "b", 88).status_code == 201
    act(client, path, "close")
    assert client.post(path + "/reveal").status_code == 400

    # 5. Reveal directly with targetNumber in body succeeds in one step
    res = client.post(path + "/reveal", json={"targetNumber": "90"})
    assert res.status_code == 200
    rev2 = res.json()["snapshot"]
    assert rev2["phase"] == "revealed" and rev2["targetNumber"] == 90
    assert [(w["participant"]["id"], w["value"], w["gap"]) for w in rev2["revealedWinners"]] == [
        ("b", 88, 2), ("a", 100, 10)
    ]
