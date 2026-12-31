from __future__ import annotations

from pathlib import Path
from typing import Iterator
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from .accounts import login_admin

REV = "X-Workspace-Revision"
SOURCE = {"X-Source-Id": "console"}


@pytest.fixture
def client(tmp_path: Path) -> Iterator[TestClient]:
    with TestClient(create_app(Settings(db_path=tmp_path / "live.db", static_dir=tmp_path))) as api:
        login_admin(api)
        yield api


def configure(client: TestClient, mode="manual", ended=False) -> str:
    project = client.get("/api/workspace").json()["projects"][0]
    project["status"] = "ended" if ended else "live"
    project["stages"].insert(0, {"moduleId": "danmaku-warm", "enabled": True,
                                 "settings": {"danmakuAuditMode": mode}})
    project["roster"].update(joinMode="wechat", scanJoinConfig={})
    url = "/api/projects/" + project["id"]
    assert client.put(url, json=project).status_code == 200
    return url + "/danmaku"


@pytest.mark.parametrize("mode,content,role,status", [
    ("direct", "广告", "participant", "approved"),
    ("autoFilter", "好运常在", "participant", "approved"),
    ("autoFilter", "刷 单广告", "participant", "pending"),
    ("manual", "加油", "participant", "pending"),
    ("manual", "官方公告", "host", "approved"),
])
def test_submission(client, mode, content, role, status):
    path = configure(client, mode)
    before = client.get("/api/workspace")
    pid = before.json()["activeId"]
    hub = client.app.state.hub
    queue = client.portal.call(hub.subscribe, pid)
    workspace = client.portal.call(hub.subscribe, None, "workspace")
    public = client.portal.call(hub.subscribe, pid, "public")
    other = client.portal.call(hub.subscribe, "other")
    body = {"content": " " + content + " ", "role": role, "senderName": "小明", "senderId": "m"}
    result = client.post(path, json=body, headers=SOURCE)
    assert result.status_code == 201
    message = result.json()["message"]
    assert message["status"] == status and message["content"] == content
    assert message["avatarText"] == "小" and result.json()["auditMode"] == mode
    event = queue.get_nowait()
    assert event["type"] == ("DANMAKU_NEW" if status == "approved" else "DANMAKU_PENDING")
    assert event["message"] == message and event["sourceId"] == "console"
    assert public.empty() == (status == "pending")
    assert queue.empty() and workspace.empty() and other.empty()
    assert client.get(path, params={"status": status}).json()["items"] == [message]
    after = client.get("/api/workspace")
    assert before.headers[REV] == after.headers[REV] and before.json() == after.json()


def test_join_and_disabled(client):
    url = configure(client).removesuffix("/danmaku")
    info = client.get(url + "?view=join").json()
    assert info["danmakuEnabled"] and info["danmakuAuditMode"] == "manual"
    joined = client.post(url + "/join", json={"mode": "wechat", "nickname": "小雨"}).json()
    project = client.get(url).json()
    member = project["roster"]["wechatMembers"][0]
    assert member["id"] == joined["participantId"] and member["avatarColor"] == joined["avatarColor"]
    project["screens"][0]["config"]["danmakuEnabled"] = False
    project["stages"] = []
    client.put(url, json=project)
    info = client.get(url + "?view=join").json()
    assert not info["danmakuEnabled"] and info["danmakuAuditMode"] == "autoFilter"


def test_validation_and_rate(client):
    path = configure(client)
    for content in (" " * 10, "啊" * 81):
        assert client.post(path, json={"content": content}).status_code == 400
    body = {"content": "好" * 80, "senderId": "a"}
    with patch("app.services.danmaku_service.monotonic", side_effect=[1, 2.99, 2.99, 3]):
        assert client.post(path, json=body).status_code == 201
        res = client.post(path, json=body)
        assert res.status_code == 429 and "2 秒" in res.json()["detail"]
        assert client.post(path, json={**body, "senderId": "b"}).status_code == 201
        assert client.post(path, json=body).status_code == 201
    assert client.post(configure(client, ended=True), json=body).status_code == 400
    missing = "/api/projects/missing/danmaku"
    assert client.get(missing).status_code == client.post(missing, json=body).status_code == 404


def test_control_and_events(client):
    path = configure(client)
    queue = client.portal.call(client.app.state.hub.subscribe)
    ids = [client.post(path, json={"content": str(i), "senderId": str(i)}).json()["message"]["id"]
           for i in range(3)]
    assert all(queue.get_nowait()["type"] == "DANMAKU_PENDING" for _ in ids)
    assert client.get(path).json()["items"] == []

    def act(index, action, kind="UPDATED"):
        result = client.post(f"{path}/{ids[index]}/moderate", json={"action": action})
        assert result.status_code == 200
        event = queue.get_nowait()
        assert event["type"] == "DANMAKU_" + kind and event["action"] == action
        return event

    assert client.post(f"{path}/{ids[0]}/moderate", json={"action": "pin"}).status_code == 400
    for i in (0, 1):
        assert act(i, "approve", "NEW")["message"]["status"] == "approved"
        assert act(i, "pin")["message"]["pinned"]
    state = client.get(path + "?status=all").json()
    assert state["stats"] == {"total": 3, "approved": 2, "pending": 1}
    assert [m["id"] for m in state["items"]] == ids[::-1]
    assert [m["id"] for m in state["items"] if m["pinned"]] == [ids[1]]
    assert not act(1, "unpin")["message"]["pinned"]
    act(0, "pin")
    assert client.get(path + "?limit=1").json()["pinned"]["id"] == ids[0]
    assert act(2, "reject", "REMOVED")["messageId"] == ids[2]
    assert act(1, "delete", "REMOVED")["messageId"] == ids[1]
    assert client.delete(path).status_code == 204
    assert queue.get_nowait()["type"] == "DANMAKU_CLEARED"
    assert client.get(path).json()["stats"]["total"] == 0


def test_revision_and_activation(client):
    before = client.get("/api/workspace")
    active = before.json()["activeId"]
    queue = client.portal.call(client.app.state.hub.subscribe)
    response = client.post("/api/workspace/active", json={"activeId": active}, headers=SOURCE)
    assert response.headers[REV] == before.headers[REV] and queue.empty()
    project = before.json()["projects"][0]
    path = "/api/projects/" + active
    headers = {**SOURCE, REV: before.headers[REV]}
    updated = client.put(path, json={**project, "title": "新标题"}, headers=headers)
    assert int(updated.headers[REV]) == int(before.headers[REV]) + 1
    assert queue.get_nowait()["sourceId"] == "console"
    assert client.put(path, json=project, headers=headers).status_code == 409
    assert client.get(path).json()["title"] == "新标题"
    other = before.json()["projects"][1]["id"]
    result = client.post("/api/workspace/active", json={"activeId": other}, headers=SOURCE)
    assert result.headers[REV] == client.get("/api/workspace").headers[REV]
    assert queue.get_nowait()["sourceId"] == "console"


def test_draw_and_rolling_control(client):
    project = client.get("/api/workspace").json()["projects"][0]
    uid = next(s["uid"] for s in project["stages"] if s["moduleId"] == "roll-lottery")
    pid = project["id"]
    queue = client.portal.call(client.app.state.hub.subscribe, pid)
    frame = dict(projectId=pid, stageUid=uid, roundId="round-1", isRolling=True,
                 rollTick=0, intervalMs=75, startedAt=1000)
    client.post("/api/realtime/rolling-frame", json=frame)
    assert queue.get_nowait()["payload"] == frame
    result = client.post(f"/api/projects/{pid}/stages/{uid}/rounds/round-1/draw",
                         json={"targetCount": 1}, headers=SOURCE)
    assert result.headers[REV] == client.get("/api/workspace").headers[REV]
    assert queue.get_nowait()["sourceId"] == "console"
    assert not queue.get_nowait()["payload"]["isRolling"]


def test_concurrent_rate_limit_and_project_isolation(client):
    from concurrent.futures import ThreadPoolExecutor

    path = configure(client, "direct")
    data = {"content": "同时发送", "senderId": "same"}
    with ThreadPoolExecutor(5) as pool:
        responses = list(pool.map(lambda _: client.post(path, json=data), range(5)))
    assert sorted(r.status_code for r in responses) == [201, 429, 429, 429, 429]
    other = client.get("/api/workspace").json()["projects"][1]
    second = f"/api/projects/{other['id']}/danmaku"
    assert client.post(second, json=data).status_code == 201
    mid = client.get(path).json()["items"][0]["id"]
    assert client.post(f"{second}/{mid}/moderate", json={"action": "delete"}).status_code == 404
    client.delete(second)
    assert client.get(path).json()["stats"]["approved"] == 1


def test_large_history_and_config_refresh(client):
    path = configure(client, "direct")
    hub = client.app.state.hub
    queue = client.portal.call(hub.subscribe, None, "workspace")
    for i in range(201):
        result = client.post(path, json={"content": str(i), "role": "host"})
        assert result.status_code == 201
    assert queue.empty()
    result = client.get(path + "?limit=500").json()
    assert result["stats"]["total"] == 201 and len(result["items"]) == 200
    assert result["items"][0]["content"] == "200"
    assert result["items"][-1]["content"] == "1"
    configure(client, "manual")
    assert client.post(path, json={"content": "测试"}).json()["message"]["status"] == "pending"


def test_stream_danmaku_reconnect_and_cleanup():
    import asyncio
    import json
    from app.services.realtime_hub import RealtimeHub

    async def verify():
        hub = RealtimeHub()
        stream = hub.stream("p", "public")
        assert "retry:" in await stream.__anext__()
        hub.publish({"type": "DANMAKU_PENDING"}, "p")
        hub.publish({"type": "DANMAKU_NEW", "message": {"content": "新年快乐"}}, "p")
        frame = await stream.__anext__()
        assert json.loads(frame.removeprefix("data: "))["message"]["content"] == "新年快乐"
        for _ in range(65):
            hub.publish({"type": "DANMAKU_NEW"}, "p")
        with pytest.raises(StopAsyncIteration):
            await stream.__anext__()
        assert not hub.listeners

    asyncio.run(verify())
