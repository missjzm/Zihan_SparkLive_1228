from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from time import monotonic, sleep
from typing import Iterator

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.db import transaction
from app.main import create_app
from .accounts import login_admin
from app.services import race_service

REV = "X-Workspace-Revision"


@pytest.fixture
def client(tmp_path: Path) -> Iterator[TestClient]:
    with TestClient(create_app(Settings(db_path=tmp_path / "live.db", static_dir=tmp_path))) as api:
        login_admin(api)
        yield api


@pytest.fixture
def clock(monkeypatch):
    time = [1700000000000]
    monkeypatch.setattr(race_service, "now_ms", lambda: time[0])
    return time


@pytest.fixture
def url(client):
    project = client.get("/api/workspace").json()["projects"][0]
    stage = {"uid": "r", "name": "冲刺", "moduleId": "shake-horse", "enabled": True,
             "runMode": "sequential", "quota": 2, "settings": {"countdownSec": 15}}
    stages = [stage, dict(stage, uid="r2", name="赛马", moduleId="custom"),
              dict(stage, uid="r3", moduleId="other", play="摇一摇竞速"),
              dict(stage, uid="off", enabled=False),
              dict(stage, uid="draw", moduleId="roll-lottery",
                   settings={"rollRounds": [{"id": "d", "winnerCount": 2}]}),
              dict(stage, uid="g", moduleId="number-guess")]
    project.update(status="live", stages=stages, globalNoRepeat=True,
                   liveState={"activeSeqIdx": 0, "rollingWinnersByStage": {}, "guessStateByStage": {}})
    path = "/api/projects/" + project["id"]
    assert client.put(path, json=project).is_success
    return path


def act(client, url, action):
    res = client.post(url + "/race/r/" + action)
    assert res.is_success, res.text
    result = res.json()
    assert res.headers[REV] == client.get("/api/workspace").headers[REV]
    assert result["updatedAt"] == client.get(url).json()["updatedAt"]
    assert result["raceState"]["phase"] == result["snapshot"]["phase"]
    return result["snapshot"]


def shake(client, url, sender, delta, **extra):
    return client.post(url + "/race/r/shake", json={
        "senderId": sender, "senderName": "骑手" + sender, "delta": delta, **extra})


def test_controls_and_active(client, url, clock):
    info = client.get(url + "?view=join").json()
    assert info["hasHorseRace"] and info["activeGame"] == "race"
    assert client.get(url + "/race/active").json()["phase"] == "idle"
    assert client.get(url + "/race/off").status_code == 404
    assert shake(client, url, "a", 1).status_code == 400
    start = act(client, url, "start")
    assert start["goAt"] == clock[0] + 3000 and start["endsAt"] == clock[0] + 18000
    assert start["targetScore"] == 90 and start["serverNow"] == clock[0]
    clock[0] += 2999
    assert shake(client, url, "a", 2).json()["detail"] == "即将发令起跑，请稍候"
    clock[0] += 1
    assert shake(client, url, "a", 2).json()["myEntry"]["score"] == 2
    clock[0] += 280
    assert shake(client, url, "a", 5).json()["myEntry"]["score"] == 7
    shake(client, url, "b", 7)
    shake(client, url, "c", 10)
    mine = client.get(url + "/race/active?sender_id=b").json()
    assert (mine["myRank"], mine["gapToFirst"], mine["totalShakes"]) == (3, 3, 24)
    result = act(client, url, "finish")
    assert [w["senderId"] for w in result["revealedWinners"]] == ["c", "a"]
    assert act(client, url, "finish") == result
    assert shake(client, url, "a", 1).status_code == 400
    reset = act(client, url, "reset")
    assert reset["phase"] == "idle" and reset["totalRacers"] == 0 and "goAt" not in reset


def test_limits_and_concurrency(client, url, clock):
    clock[0] = act(client, url, "start")["goAt"]
    for invalid in (0, -1, 21, 1.5, True):
        assert shake(client, url, "a", invalid).status_code == 422
    assert shake(client, url, " ", 1).status_code == 400
    first = shake(client, url, "a", 20).json()["myEntry"]
    assert first["score"] == 12 and 0 <= first["horseIdx"] < 10
    clock[0] += 250
    with ThreadPoolExecutor(max_workers=5) as pool:
        packets = list(pool.map(lambda _: shake(client, url, "a", 20).json(), range(5)))
    assert sum(p["acceptedDelta"] for p in packets) == 6
    assert packets[-1]["myEntry"]["score"] == 18
    with transaction(client.app.state.db) as conn:
        assert conn.execute("SELECT peak_cps FROM race_entries").fetchone()[0] == 24
    new = act(client, url, "start")
    assert new["totalShakes"] == 0
    clock[0] = new["goAt"]
    assert shake(client, url, "a", 3, goAt=clock[0]-1).status_code == 400
    assert shake(client, url, "a", 3).json()["myEntry"]["horseIdx"] == first["horseIdx"]


def test_sse_expiry_and_throttle(client, url, clock):
    public, all_events, workspace, mod = [
        client.portal.call(client.app.state.hub.subscribe, None, c)
        for c in ("public", "all", "workspace", "moderator")]

    def event(kind):
        item = public.get_nowait()
        assert item == all_events.get_nowait() and item["type"] == kind
        if kind == "PROJECT_UPDATED":
            assert item == workspace.get_nowait() and item["source"] == "race"
        return item

    start = act(client, url, "start")
    assert event("RACE_STATE")["phase"] == "racing"
    event("PROJECT_UPDATED")
    before = client.get("/api/workspace").headers[REV]
    clock[0] = start["goAt"]
    shake(client, url, "a", 7)
    assert event("RACE_TICK")["leadChanged"] is False
    shake(client, url, "b", 5)
    assert public.empty()
    clock[0] += 140
    shake(client, url, "b", 3)
    tick = event("RACE_TICK")
    assert tick["leadChanged"] and tick["leaderName"] == "骑手b" and tick["totalShakes"] == 15
    for i in range(10):
        shake(client, url, str(i), 1)
    assert public.empty() and workspace.empty()
    clock[0] += 150
    shake(client, url, "b", 2)
    tick = event("RACE_TICK")
    assert len(tick["leaderboard"]) == 8 and tick["totalRacers"] == 12
    assert client.get("/api/workspace").headers[REV] == before
    clock[0] = start["endsAt"]
    res = shake(client, url, "a", 2)
    assert res.status_code == 400 and res.json()["detail"] == "本轮赛马已冲线结束"
    assert event("RACE_STATE")["phase"] == "finished"
    event("PROJECT_UPDATED")
    assert act(client, url, "finish")["totalShakes"] == 27
    assert public.empty() and mod.empty() and workspace.empty()


@pytest.mark.parametrize("exclude,expected", [(True, ["b"]), (False, ["a", "b"])])
def test_cross_stage_exclusions(client, url, clock, exclude, expected):
    project = client.get(url).json()
    project["globalNoRepeat"] = exclude
    project["liveState"]["guessStateByStage"]["g"] = {
        "phase": "revealed", "revealedWinners": [{"participant": {"id": "a"}}]}
    project["roster"].update(joinMode="excel", members=[{"id": s, "values": {"name": s}} for s in "bc"])
    client.put(url, json=project)
    clock[0] = act(client, url, "start")["goAt"]
    shake(client, url, "a", 10)
    shake(client, url, "b", 6)
    assert [w["participant"]["id"] for w in act(client, url, "finish")["revealedWinners"]] == expected
    draw = client.post(url + "/stages/draw/rounds/d/draw", json={"targetCount": 2}).json()
    assert draw["poolSize"] == (1 if exclude else 2)


def test_race_winner_stays_excluded_when_only_guesser(client, url, clock):
    clock[0] = act(client, url, "start")["goAt"]
    assert shake(client, url, "solo", 5).is_success
    assert act(client, url, "finish")["revealedWinners"][0]["senderId"] == "solo"
    project = client.get(url).json()
    project["liveState"]["activeSeqIdx"] = 5
    client.put(url, json=project)
    guess = url + "/guess/g/"
    assert client.post(guess + "start").is_success
    assert client.post(guess + "submit", json={"senderId": "solo", "value": 618}).is_success
    assert client.post(guess + "close").is_success
    assert client.post(guess + "reveal").json()["snapshot"]["revealedWinners"] == []


def test_scope_and_delete(client, url, clock):
    clock[0] = act(client, url, "start")["goAt"]
    assert shake(client, url, "a", 3).is_success
    project = client.get(url).json()
    for index in [1, 2, 4]:
        project["liveState"]["activeSeqIdx"] = index
        client.put(url, json=project)
        active = client.get(url + "/race/active").json()
        assert active["isCurrentStage"] == (index != 4)
        assert shake(client, url, "a", 1).status_code == 400
    project["liveState"]["activeSeqIdx"] = 0
    client.put(url, json={**project, "status": "ended"})
    assert client.post(url + "/race/r/start").status_code == 400
    assert shake(client, url, "a", 1).status_code == 400
    assert client.delete(url).status_code == 204
    with transaction(client.app.state.db) as conn:
        assert conn.execute("SELECT count(*) FROM race_entries").fetchone()[0] == 0


def test_unattended_finish(client, url):
    start = act(client, url, "start")
    assert client.app.state.race.deadlines() == [(url.split("/")[-1], "r", start["endsAt"])]
    assert client.app.state.race.expire(url.split("/")[-1], "r", start["endsAt"] - 1) is None
    project = client.get(url).json()
    project["stages"][0]["settings"]["countdownSec"] = 1
    client.put(url, json=project)
    act(client, url, "start")
    until = monotonic() + 6
    while monotonic() < until:
        if client.get(url + "/race/r").json()["phase"] == "finished":
            return
        sleep(0.2)
    pytest.fail("race timer did not settle")


def test_last_throttled_update_reaches_display(client, url, clock):
    clock[0] = act(client, url, "start")["goAt"]
    queue = client.portal.call(client.app.state.hub.subscribe, None, "public")
    shake(client, url, "a", 7)
    assert queue.get_nowait()["totalShakes"] == 7
    shake(client, url, "b", 4)
    assert queue.empty()
    clock[0] += 150
    until = monotonic() + 2
    while queue.empty() and monotonic() < until:
        sleep(0.02)
    tick = queue.get_nowait()
    assert tick["type"] == "RACE_TICK" and tick["totalShakes"] == 11
    assert tick["totalRacers"] == 2 and not tick["leadChanged"]
    assert queue.empty()


def test_retry_after_lost_response_and_stale_deadline(client, url, clock):
    start = act(client, url, "start")
    clock[0] = start["goAt"]
    assert shake(client, url, "a", 4, expectedScore=0).json()["acceptedDelta"] == 4
    clock[0] += 280
    retry = shake(client, url, "a", 4, expectedScore=0).json()
    assert retry["acceptedDelta"] == 0 and retry["myEntry"]["score"] == 4
    assert shake(client, url, "a", 3, expectedScore=4).json()["myEntry"]["score"] == 7
    act(client, url, "start")
    clock[0] = start["endsAt"]
    assert client.app.state.race.expire(url.split("/")[-1], "r", clock[0]) is None
    assert client.get(url + "/race/r").json()["phase"] == "racing"
