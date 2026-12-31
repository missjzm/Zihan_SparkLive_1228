from concurrent.futures import ThreadPoolExecutor
from time import monotonic, sleep

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.db import transaction
from app.main import create_app
from app.routers.red_packet import shutdown
from app.services import red_packet_service as rain
from .accounts import login_admin

PROJECT = "/api/projects/proj-sample-team"
ACTIONS = ["start", "stop", "next-round", "select-round", "reset"]


@pytest.fixture
def clock(monkeypatch):
    value = [1700000000000]
    monkeypatch.setattr(rain, "now_ms", lambda: value[0])
    return value


@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(Settings(db_path=tmp_path / "rain.db", static_dir=tmp_path))) as api:
        login_admin(api)
        yield api


@pytest.fixture
def url(client):
    project = client.get(PROJECT).json()
    stage = next(s for s in project["stages"] if s["moduleId"] == "red-packet-rain")
    project.update(status="live", stages=[stage], liveState={"activeSeqIdx": 0})
    assert client.put(PROJECT, json=project).is_success
    return PROJECT + "/stages/" + stage["uid"] + "/red-packet"


def act(client, url, action, **options):
    res = client.post(url + "/" + action, json=options)
    assert res.is_success, res.text
    data = res.json()
    assert data["redPacketState"]["phase"] == data["snapshot"]["phase"]
    assert res.headers["X-Workspace-Revision"]
    return data["snapshot"]


def grab(client, url, sender="a", **extra):
    return client.post(url + "/grab", json={"senderId": sender, "senderName": "嘉宾" + sender, **extra})


def test_public_and_protected(client, url, clock):
    clock[0] = act(client, url, "start")["goAt"]
    client.cookies.clear()
    info = client.get(PROJECT + "?view=join").json()
    assert info["hasRedPacket"] and info["activeGame"] == "red-packet"
    rounds = client.get(url).json()["rounds"]
    assert [(r["packetCount"], r["budgetCents"]) for r in rounds] == [(30, 50000), (25, 80000), (20, 120000)]
    assert all(r["durationSec"] == 20 and r["maxPerPlayer"] == 5 for r in rounds)
    assert grab(client, url).is_success
    for action in ACTIONS:
        assert client.post(url + "/" + action).status_code == 401
    assert client.post("/api/auth/register", json={"username": "outsider", "password": "rain123"}).is_success
    for action in ACTIONS:
        assert client.post(url + "/" + action).status_code == 403
    assert grab(client, url, "other").is_success


def test_three_rounds_concurrent_conservation_and_honor(client, url, clock):
    first = act(client, url, "start")
    assert first["goAt"] == clock[0] + 3000 and first["endsAt"] == clock[0] + 23000
    clock[0] = first["goAt"] - 1
    assert grab(client, url).status_code == 400
    clock[0] += 1
    with ThreadPoolExecutor(10) as pool:
        results = list(pool.map(lambda i: grab(client, url, str(i)), range(40)))
    amounts = [r.json()["amountCents"] for r in results if r.is_success]
    assert len(amounts) == 30 and min(amounts) >= 100 and sum(amounts) == 50000
    ended = client.get(url).json()
    assert ended["phase"] == "round_ended" and ended["remainingCents"] == ended["remainingPackets"] == 0
    assert ended["roundLeaderboard"][0]["amountCents"] == max(amounts)
    second = act(client, url, "next-round")
    assert (second["currentRoundIndex"], second["phase"]) == (1, "idle")
    assert (second["remainingPackets"], second["remainingCents"]) == (25, 80000)
    clock[0] = act(client, url, "start")["goAt"]
    assert grab(client, url, goAt=first["goAt"]).status_code == 400
    cents = grab(client, url).json()["amountCents"]
    live = client.get(PROJECT).json()["liveState"]["redPacketStateByStage"][second["stageUid"]]
    assert live["remainingPackets"] == 24 and live["remainingCents"] == 80000 - cents
    assert act(client, url, "stop")["phase"] == "round_ended"
    third = act(client, url, "next-round", autoStart=True)
    assert third["currentRoundIndex"] == 2 and third["remainingCents"] == 120000
    clock[0] = third["endsAt"]
    last = grab(client, url).json()
    mine = client.get(url + "?sender_id=a").json()
    assert mine["myTotalCents"] == cents + last["amountCents"] and mine["myTotalCount"] == 2
    assert mine["myRoundCount"] == 1 and mine["myRoundCents"] == last["amountCents"]
    final = act(client, url, "stop")
    assert final["phase"] == "finished" and len(final["completedRoundIds"]) == 3
    assert len(final["roundWinnersByRound"]) == 3
    state = client.get(PROJECT + "?view=display").json()["liveState"]["redPacketStateByStage"][final["stageUid"]]
    assert [w["participant"]["id"] for w in state["revealedWinners"]] == [
        w["senderId"] for w in final["overallLeaderboard"]]
    assert client.post(url + "/next-round").status_code == 400


def test_select_replay_limits_and_reset(client, url, clock):
    assert act(client, url, "next-round")["currentRoundIndex"] == 1
    assert act(client, url, "select-round", roundIndex=0)["phase"] == "idle"
    clock[0] = act(client, url, "start")["goAt"]
    for action in ("select-round", "next-round", "start"):
        assert client.post(url + "/" + action, json={"roundIndex": 2}).status_code == 400
    assert grab(client, url).is_success
    clock[0] += 299
    assert grab(client, url).status_code == 400
    clock[0] += 1
    for _ in range(4):
        assert grab(client, url).is_success
        clock[0] += 300
    assert grab(client, url).status_code == 400
    act(client, url, "stop")
    assert act(client, url, "select-round", roundId="round-3")["currentRoundIndex"] == 2
    assert act(client, url, "select-round", roundIndex=0)["totalGrabbedCount"] == 5
    new = act(client, url, "start")
    assert new["remainingPackets"] == 30 and new["completedRoundIds"] == [] and not new["overallLeaderboard"]
    clock[0] = new["goAt"]
    assert grab(client, url).is_success
    reset = act(client, url, "reset")
    assert reset["phase"] == "idle" and reset["currentRoundIndex"] == 0
    assert not reset["overallLeaderboard"] and not reset["revealedWinners"]
    with transaction(client.app.state.db) as conn:
        assert conn.execute("SELECT count(*) FROM red_packet_grabs").fetchone()[0] == 0


def test_tick_throttle_lucky_and_expiry(client, url, clock, monkeypatch):
    queues = [client.portal.call(client.app.state.hub.subscribe, None, c) for c in ("public", "all", "workspace")]

    def check_events():
        items = []
        while not queues[0].empty():
            item = queues[0].get_nowait()
            assert item == queues[1].get_nowait()
            if item["type"] == "PROJECT_UPDATED":
                assert item == queues[2].get_nowait()
            items.append(item["type"])
        assert queues[2].empty()
        return items

    changes = ["REDPACKET_STATE", "PROJECT_UPDATED"]
    start = act(client, url, "start")
    assert check_events() == changes
    clock[0] = start["goAt"]
    monkeypatch.setattr(rain.secrets, "randbelow", lambda n: 0)
    assert grab(client, url).is_success
    assert check_events() == ["REDPACKET_TICK"]
    assert grab(client, url, "b").is_success and not check_events()
    monkeypatch.setattr(rain.secrets, "randbelow", lambda n: n - 1)
    assert grab(client, url, "c").json()["isLucky"]
    assert check_events() == ["REDPACKET_TICK"]
    clock[0] = start["endsAt"] + 1
    assert grab(client, url, "d").status_code == 400
    assert check_events() == changes
    assert act(client, url, "next-round")["phase"] == "idle"
    assert check_events() == changes


def test_config_guards_and_delete(client, url, clock):
    project = client.get(PROJECT).json()
    stage = project["stages"][0]
    stage.update(moduleId="custom", name="发红包", enabled=False)
    assert client.put(PROJECT, json=project).is_success
    assert client.post(url + "/start").status_code == 400
    stage["enabled"] = True
    project["status"] = "ended"
    client.put(PROJECT, json=project)
    assert client.post(url + "/start").status_code == 400
    project["status"] = "live"
    config = dict(id="only", label="好运", packetCount=2, budgetCents=199, maxPerPlayer=1)
    stage["settings"] = {"redPacketRounds": [config]}
    client.put(PROJECT, json=project)
    assert client.post(url + "/start").status_code == 400
    config["budgetCents"] = 200
    client.put(PROJECT, json=project)
    clock[0] = act(client, url, "start")["goAt"]
    assert grab(client, url).json()["amountCents"] == 100
    assert grab(client, url, "b").json()["phase"] == "finished"
    assert client.delete(PROJECT).is_success
    with transaction(client.app.state.db) as conn:
        assert conn.execute("SELECT count(*) FROM red_packet_grabs").fetchone()[0] == 0


def test_recover_timer_after_restart(client, url, clock, tmp_path):
    first = act(client, url, "start")
    client.portal.call(shutdown, client.app)
    clock[0] = first["endsAt"] - 50
    app = create_app(Settings(db_path=client.app.state.db, static_dir=tmp_path))
    with TestClient(app) as other:
        events = other.portal.call(app.state.hub.subscribe, None, "public")
        clock[0] += 51
        deadline = monotonic() + 2
        while events.empty() and monotonic() < deadline:
            sleep(0.01)
        assert events.get_nowait()["phase"] == "round_ended"
        assert other.get(url).json()["completedRoundIds"] == ["round-1"]


def test_trailing_tick_preserves_revision_and_private_totals(client, url, clock, monkeypatch):
    clock[0] = act(client, url, "start")["goAt"]
    monkeypatch.setattr(rain.secrets, "randbelow", lambda n: 0)
    queue = client.portal.call(client.app.state.hub.subscribe, None, "public")
    rev = client.get("/api/workspace").headers["X-Workspace-Revision"]
    assert grab(client, url, "a").is_success
    assert queue.get_nowait()["totalGrabbedCount"] == 1
    assert grab(client, url, "b").is_success
    deadline = monotonic() + 2
    while queue.empty() and monotonic() < deadline:
        sleep(0.01)
    event = queue.get_nowait()
    assert event["type"] == "REDPACKET_TICK" and event["totalGrabbedCount"] == 2
    assert "myRoundCents" not in event and "myTotalCount" not in event
    assert queue.empty() and client.get("/api/workspace").headers["X-Workspace-Revision"] == rev


def test_replay_only_replaces_selected_round_and_ignores_old_timer(client, url, clock):
    original = act(client, url, "start")
    clock[0] = original["goAt"]
    assert grab(client, url).is_success
    act(client, url, "stop")
    clock[0] = act(client, url, "next-round", autoStart=True)["goAt"]
    kept = grab(client, url, "b").json()
    act(client, url, "stop")
    act(client, url, "select-round", roundIndex=0)
    replay = act(client, url, "start")
    assert replay["completedRoundIds"] == ["round-2"]
    assert replay["remainingCents"] == 50000 and replay["remainingPackets"] == 30
    assert replay["overallLeaderboard"][0]["amountCents"] == kept["amountCents"]
    clock[0] = original["endsAt"] + 1
    service = client.app.state.red_packet
    assert service.expire("proj-sample-team", replay["stageUid"], original["endsAt"]) is None
    assert grab(client, url, goAt=original["goAt"]).status_code == 400
    assert grab(client, url, goAt=replay["goAt"]).is_success
