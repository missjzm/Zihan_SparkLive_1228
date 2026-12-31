from __future__ import annotations

import asyncio
import itertools
import json
import sqlite3
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Iterator
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from openpyxl import Workbook, load_workbook

from app.config import Settings
from app.main import create_app
from .accounts import login_admin
from app.schemas import Payload
from app.services.lottery_service import shuffle
from app.services.realtime_hub import RealtimeHub


@pytest.fixture
def settings() -> Iterator[Settings]:
    with TemporaryDirectory() as directory:
        root = Path(directory)
        yield Settings(db_path=root / "test.db", static_dir=root / "dist")


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings)) as api:
        login_admin(api)
        yield api


@pytest.fixture
def project(client: TestClient) -> Payload:
    return client.get("/api/workspace").json()["projects"][0]


def url(project: Payload) -> str:
    return "/api/projects/" + project["id"]


def configure(client: TestClient, project: Payload, mode: str, **config: object) -> str:
    project["roster"].update(joinMode=mode, scanJoinConfig=config)
    assert client.put(url(project), json=project).is_success
    return url(project) + "/join"


def test_health_and_seed(client: TestClient, settings: Settings, project: Payload) -> None:
    assert client.get("/api/health").json() == {"status": "ok", "service": "sparklive-backend"}
    data = client.get("/api/workspace").json()
    assert data["activeId"] == project["id"]
    assert project["screens"][0]["config"] == project["globalScreen"]
    assert project["roster"]["members"] and project["stages"] and project["liveState"]
    with TestClient(create_app(settings)) as restart:
        login_admin(restart)
        assert restart.get("/api/workspace").json() == data
    assert client.get("/").status_code == 404


def test_crud(client: TestClient, project: Payload) -> None:
    project["id"] = "new"
    assert client.get(url(project)).status_code == 404
    assert client.post("/api/projects", json=project).status_code == 201
    assert client.post("/api/projects", json=project).status_code == 409
    assert client.post("/api/workspace/active", json={"activeId": "new"}).is_success
    assert client.get("/api/workspace").json()["activeId"] == "new"
    project["title"] = "更新活动"
    assert client.put(url(project), json=project).is_success
    assert client.get(url(project)).json()["title"] == "更新活动"
    assert client.delete(url(project)).status_code == 204
    assert client.get(url(project)).status_code == 404
    assert client.get("/api/workspace").json()["activeId"] != "new"
    assert client.post("/api/workspace/active", json={"activeId": "new"}).status_code == 404


def test_batch_and_conflict(client: TestClient, settings: Settings, project: Payload) -> None:
    res = client.get("/api/workspace")
    revision = {"X-Workspace-Revision": res.headers["X-Workspace-Revision"]}
    body = {"projects": [project], "activeId": project["id"]}
    project["title"] = "并发保存"
    assert client.put("/api/workspace", json=body, headers=revision).is_success
    assert client.put("/api/workspace", json=res.json(), headers=revision).status_code == 409
    assert client.put("/api/workspace", json={**body, "activeId": "missing"}).status_code == 400
    assert len(client.get("/api/workspace").json()["projects"]) == 1
    with sqlite3.connect(settings.db_path) as db:
        assert db.execute("PRAGMA journal_mode").fetchone()[0] == "wal"
        assert db.execute("SELECT version FROM projects").fetchone()[0] == 2
    assert client.put("/api/workspace", json={"projects": [], "activeId": ""}).is_success
    with TestClient(create_app(settings)) as restart:
        login_admin(restart)
        assert restart.get("/api/workspace").json()["projects"] == []


def test_whitelist(client: TestClient, project: Payload) -> None:
    path = configure(client, project, "excel")
    assert client.post(path, json={"mode": "excel", "excelQuery": "无此人"}).status_code == 400
    assert client.post(path, json={"mode": "wechat"}).status_code == 400
    joined = client.post(path, json={"mode": "excel", "excelQuery": " xr-0102 "})
    assert joined.json()["displayName"] == "林知夏"
    assert client.get(url(project)).json()["roster"] == project["roster"]


def test_code_and_password(client: TestClient, project: Payload) -> None:
    project["roster"]["eventJoinCode"] = "Ab12"
    path = configure(client, project, "code", requireNickname=True, authMode="password", authPassword="pin")
    info = client.get(url(project), params={"view": "join"}).json()
    assert info["authMode"] == "password" and info["joinMode"] == "code"
    assert "roster" not in info and "pin" not in str(info) and "Ab12" not in str(info)
    body = {"mode": "code", "joinCode": "wrong"}
    for field, correct, message in [("joinCode", "ab12", "活动代码"), ("nickname", "小李", "昵称"),
                                    ("authInput", "pin", "密码")]:
        error = client.post(path, json=body)
        assert error.status_code == 400 and message in error.json()["detail"]
        body[field] = correct
    assert client.post(path, json=body).is_success
    saved = client.get(url(project)).json()
    member = saved["roster"]["wechatMembers"][0]
    assert member["nickname"] == "小李" and "pin" not in str(member)
    assert saved["updatedAt"] > project["updatedAt"]
    assert saved["expectedHeadcount"] == project["expectedHeadcount"] + 1


def test_field_and_ended(client: TestClient, project: Payload) -> None:
    path = configure(client, project, "both", authMode="field", authFieldKey="empNo")
    assert client.post(path, json={"mode": "both", "authInput": "fake"}).status_code == 400
    assert client.post(path, json={"mode": "both", "authInput": "XR-0102"}).is_success
    project["status"] = "ended"
    configure(client, project, "wechat")
    assert "结束" in client.post(path, json={"mode": "wechat"}).json()["detail"]


def test_concurrent_join(client: TestClient, project: Payload) -> None:
    path = configure(client, project, "wechat")
    before = client.get("/api/workspace")
    queue = client.portal.call(client.app.state.hub.subscribe, project["id"])
    with ThreadPoolExecutor(5) as pool:
        futures = [pool.submit(client.post, path, json={"mode": "wechat", "nickname": str(i)})
                   for i in range(8)]
        assert all(f.result().is_success for f in futures)
    assert queue.get_nowait()["source"] == "join"
    assert client.put("/api/workspace", json=before.json(), headers={
        "X-Workspace-Revision": before.headers["X-Workspace-Revision"]
    }).status_code == 409
    after = client.get(url(project)).json()
    assert after["expectedHeadcount"] == project["expectedHeadcount"] + 8


def test_shuffle_all_three_member_permutations() -> None:
    results = set()
    for a, b in itertools.product(range(3), range(2)):
        people = [{"id": i} for i in range(3)]
        with patch("secrets.randbelow", side_effect=[a, b]) as random:
            shuffle(people)
            assert [call.args[0] for call in random.call_args_list] == [3, 2]
        results.add(tuple(p["id"] for p in people))
    assert len(results) == 6


def test_draw_and_logs(client: TestClient, project: Payload) -> None:
    stage = next(s for s in project["stages"] if s["moduleId"] == "roll-lottery")
    uid = stage["uid"]
    path = f"{url(project)}/stages/{uid}/rounds/"
    body = {"targetCount": 99, "candidateIds": ["fake", "p-1", "p-2", "p-3", "p-4", "p-4"]}
    first = client.post(path + "round-1/draw", json=body).json()
    assert first["poolSize"] == 4 and first["winnerCount"] == 3
    ids = {w["id"] for w in first["winners"]}
    assert len(ids) == 3 and "fake" not in ids
    second = client.post(path + "round-2/draw", json=body).json()
    assert second["poolSize"] == second["winnerCount"] == 1
    assert second["winners"][0]["id"] not in ids
    assert client.post(path + "round-3/draw", json=body).status_code == 400
    stored = client.get(url(project)).json()["liveState"]["rollingWinnersByStage"][uid]
    assert stored["round-2"] == second["winners"]
    logs = client.get(url(project) + "/draw-logs").json()
    assert [log["id"] for log in logs] == [second["auditLogId"], first["auditLogId"]]
    assert set(logs[1]["winnerIds"]) == ids
    assert logs[0]["algorithm"] == "python-secrets-fisher-yates"


def test_allow_repeats_after_empty_round(client: TestClient, project: Payload) -> None:
    stage = next(s for s in project["stages"] if s["moduleId"] == "roll-lottery")
    uid = stage["uid"]
    path = f"{url(project)}/stages/{uid}/rounds/"
    body = {"targetCount": 1, "candidateIds": ["p-1"]}
    first = client.post(path + "round-1/draw", json=body)
    assert first.is_success
    saved = client.get(url(project)).json()
    saved["liveState"]["selectedRoundByStage"][uid] = "round-2"
    revision = {"X-Workspace-Revision": first.headers["X-Workspace-Revision"]}
    assert client.put(url(project), headers=revision, json=saved).is_success
    display = client.get(url(project) + "?view=display").json()
    assert display["liveState"]["selectedRoundByStage"][uid] == "round-2"
    assert client.post(path + "round-2/draw", json=body).status_code == 400
    target = next(s for s in saved["stages"] if s["uid"] == uid)
    target["settings"]["repeatWinPolicy"] = "allow"
    assert client.put(url(project), json=saved).is_success
    second = client.post(path + "round-2/draw", json=body)
    assert second.json()["winners"] == first.json()["winners"]


def test_draw_rollback(client: TestClient, settings: Settings, project: Payload) -> None:
    stage = next(s for s in project["stages"] if s["moduleId"] == "roll-lottery")
    path = f"{url(project)}/stages/{stage['uid']}/rounds/round-1/draw"
    with sqlite3.connect(settings.db_path) as db:
        db.execute("""CREATE TRIGGER reject_log BEFORE INSERT ON draw_audit_logs
                      BEGIN SELECT RAISE(ABORT, 'audit unavailable'); END""")
    with pytest.raises(sqlite3.IntegrityError, match="audit unavailable"):
        client.post(path, json={"targetCount": 1})
    assert client.get(url(project)).json() == project
    assert client.get(url(project) + "/draw-logs").json() == []


def test_repeat_policy(client: TestClient, project: Payload) -> None:
    stage = next(s for s in project["stages"] if s["moduleId"] == "roll-lottery")
    other = project["stages"][0]
    project["liveState"]["rollingWinnersByStage"][other["uid"]] = {"previous": [{"id": "p-1"}]}
    path = f"{url(project)}/stages/{stage['uid']}/rounds/round-1/draw"
    body = {"candidateIds": ["p-1"], "targetCount": 1}
    for policy, expected in [("inherit", 400), ("exclude", 200)]:
        other["settings"]["repeatWinPolicy"] = policy
        configure(client, project, "excel")
        assert client.post(path, json=body).status_code == expected


def test_guess_exclusion_and_forged_pool(client: TestClient, project: Payload) -> None:
    stage = next(s for s in project["stages"] if s["moduleId"] == "roll-lottery")
    guess = next(s for s in project["stages"] if s["moduleId"] == "number-guess")
    project["liveState"]["guessStateByStage"][guess["uid"]] = {
        "phase": "revealed", "revealedWinners": [{"participant": {"id": "p-1"}}],
    }
    configure(client, project, "excel")
    path = f"{url(project)}/stages/{stage['uid']}/rounds/round-1/draw"
    pool = [{"id": "fake"}, {"id": "p-1"}]
    assert client.post(path, json={"eligiblePool": pool, "targetCount": 1}).status_code == 400
    pool.append({"id": "p-2", "values": {"name": "伪造"}})
    result = client.post(path, json={"eligiblePool": pool, "targetCount": 1})
    assert result.json()["winners"] == [project["roster"]["members"][1]]


def workbook(content: bytes) -> Workbook:
    book = load_workbook(BytesIO(content))
    for sheet in book:
        assert sheet.sheet_state == "visible"
        assert all(cell.font.name == "Calibri" for row in sheet for cell in row if cell.value)
    return book


def test_template_import_export(client: TestClient, project: Payload) -> None:
    template = client.get("/api/roster/template").content
    book = workbook(template)
    assert book.sheetnames == ["人员名单", "填写说明"]
    book.active["E1"] = "桌号"
    book.active["E2"] = "001"
    data = BytesIO()
    book.save(data)
    files = {"file": ("template.xlsx", data.getvalue())}
    parsed = client.post("/api/roster/parse", files=files).json()
    assert parsed["stats"]["importedCount"] == 3
    assert parsed["stats"]["customFieldLabels"] == ["桌号"]
    path = url(project) + "/roster"
    assert client.post(path + "/import", files=files).is_success
    exported = workbook(client.get(path + "/export").content)
    assert exported.active["E1"].value == "桌号" and exported.active["E2"].value == "001"


def test_csv(client: TestClient) -> None:
    data = "\ufeffname,团队,岗位,岗位\n张三,市场部,001,甲\n,,,\n".encode()
    result = client.post("/api/roster/parse", files={"file": ("a.csv", data)}).json()
    assert result["stats"]["skippedEmptyRows"] == 1
    assert result["roster"]["members"][0]["values"]["custom_岗位_2"] == "甲"
    assert client.post("/api/roster/parse", files={"file": ("bad.xlsx", b"bad")}).status_code == 400


def test_planner(client: TestClient) -> None:
    body = dict(headcount="500 人以上", venue="大型宴会厅", vibe="端庄正式",
                plays=["实时弹幕", "摇一摇竞技", "红包雨", "滚动抽奖"], extraNote="客户晚宴")
    plan = client.post("/api/ai-planner/generate", json=body).json()
    assert plan["fromAi"] and plan["themeId"] == "orchid" and plan["title"] == "客户晚宴"
    assert plan["screenSpec"].startswith("32:9")
    assert len(plan["stages"]) == 4 and plan["stages"][-1]["prize"] == "特等奖 · 5 份"


def test_frames(client: TestClient, project: Payload) -> None:
    hub = client.app.state.hub
    queues = [client.portal.call(hub.subscribe, pid) for pid in (None, project["id"], "other")]
    frame = dict(projectId=project["id"], stageUid="s", roundId="r", isRolling=True, rollTick=7)
    assert client.post("/api/realtime/rolling-frame", json=frame).is_success
    for q in queues[:2]:
        assert q.get_nowait() == {"type": "ROLLING_FRAME", "payload": frame}
    assert queues[-1].empty()
    assert client.get("/api/realtime/snapshot", params={"project_id": project["id"]}).json()["rollingFrame"] == frame


def test_stream_cleanup() -> None:
    async def consume() -> None:
        hub = RealtimeHub()
        stream = hub.stream("a")
        assert "retry:" in await stream.__anext__()
        hub.updated("a", "join")
        assert json.loads((await stream.__anext__())[6:])["source"] == "join"
        await stream.aclose()
        assert not hub.listeners
    asyncio.run(consume())


def test_spa(settings: Settings) -> None:
    settings.static_dir.mkdir()
    (settings.static_dir / "index.html").write_text("SPA")
    (settings.static_dir / "file.js").write_text("js")
    with TestClient(create_app(settings)) as api:
        assert api.get("/studio/test").text == "SPA"
        assert api.get("/file.js").text == "js"
        assert api.get("/api/missing").status_code == 404
        assert api.get("/api/health").is_success


def test_paused_draw_does_not_write(client: TestClient, project: Payload) -> None:
    stage = next(s for s in project["stages"] if s["moduleId"] == "roll-lottery")
    stage["enabled"] = False
    assert client.put(url(project), json=project).is_success
    path = f"{url(project)}/stages/{stage['uid']}/rounds/round-1/draw"
    assert client.post(path, json={"targetCount": 1}).status_code == 400
    assert client.get(url(project) + "/draw-logs").json() == []
