from __future__ import annotations

import secrets
from pathlib import Path
from sqlite3 import Connection, Row
from typing import Literal, Optional
from uuid import uuid4

from pydantic import AliasChoices, BaseModel, ConfigDict, Field, ValidationError

from ..db import transaction
from ..schemas import Payload
from .join_service import is_red_packet_stage
from .project_store import ServiceError, load, now_ms, revision, save

Action = Literal["start", "stop", "next-round", "select-round", "reset"]
Scope = tuple[str, str]
MIN_CENTS = 100
TOP = 5
DEFAULTS = [
    {"id": "round-1", "label": "第 1 轮 · 幸运红包雨", "packetCount": 30, "budgetCents": 50000},
    {"id": "round-2", "label": "第 2 轮 · 锦鲤加码雨", "packetCount": 25, "budgetCents": 80000},
    {"id": "round-3", "label": "第 3 轮 · 压轴黄金雨", "packetCount": 20, "budgetCents": 120000},
]


class Round(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    id: str = Field(min_length=1)
    label: str = Field(min_length=1, validation_alias=AliasChoices("label", "name"))
    durationSec: int = Field(20, strict=True, gt=0)
    packetCount: int = Field(strict=True, gt=0)
    budgetCents: int = Field(strict=True, gt=0, le=2**53 - 1)
    maxPerPlayer: int = Field(5, strict=True, gt=0)


class Control(BaseModel):
    roundIndex: Optional[int] = Field(None, strict=True, ge=0)
    roundId: Optional[str] = None
    autoStart: bool = False


class Grab(BaseModel):
    senderId: str = Field(min_length=1, max_length=160)
    senderName: str = Field(max_length=160)
    avatarText: Optional[str] = Field(None, max_length=32)
    avatarColor: Optional[str] = Field(None, max_length=64)
    goAt: Optional[int] = None
    roundId: Optional[str] = None


def initial(stage: Payload) -> Payload:
    raw = (stage.get("settings") or {}).get("redPacketRounds") or DEFAULTS
    try:
        rounds = [Round.model_validate(item).model_dump() for item in raw]
    except (TypeError, ValidationError):
        raise ServiceError("请检查红包轮次的名称、时长、数量、金额与限抢次数")
    if not rounds or len({r["id"] for r in rounds}) != len(rounds):
        raise ServiceError("红包轮次 ID 不能为空或重复")
    if any(r["budgetCents"] < MIN_CENTS * r["packetCount"] for r in rounds):
        raise ServiceError("每个红包至少需要 1 元预算")
    return {"rounds": rounds, "completedRoundIds": [], "currentRoundIndex": 0,
            "roundWinnersByRound": {}, "revealedWinners": [], "phase": "idle",
            "startedAt": None, "goAt": None, "endsAt": None}


def current(state: Payload) -> Payload:
    return state["rounds"][state["currentRoundIndex"]]


def find_stage(project: Payload, uid: str) -> Payload:
    stage = next((s for s in project["stages"] if s["uid"] == uid and is_red_packet_stage(s)), None)
    if not stage:
        raise ServiceError("未找到红包雨环节", 404)
    return stage


def runtime(project: Payload, stage: Payload, reset: bool = False) -> Payload:
    if not project.get("liveState"):
        project["liveState"] = {"activeSeqIdx": 0, "completedUids": [], "selectedRoundByStage": {},
                                "rollingWinnersByStage": {}, "guessStateByStage": {}, "broadcastHistory": []}
    states = project["liveState"].setdefault("redPacketStateByStage", {})
    uid = stage["uid"]
    state = states.get(uid)
    if reset or not state:
        states[uid] = initial(stage)
    elif state["phase"] == "idle" and not state["completedRoundIds"]:
        # Before the first start, keep the selection when the editor changes the setup.
        fresh = initial(stage)
        ids = [r["id"] for r in fresh["rounds"]]
        selected = current(state)["id"]
        fresh["currentRoundIndex"] = ids.index(selected) if selected in ids else 0
        states[uid] = fresh
    return states[uid]


def count_pool(conn: Connection, scope: Scope, state: Payload) -> None:
    # The grab ledger is authoritative even when a workspace save overlaps a burst of taps.
    config = current(state)
    if state["phase"] == "idle":
        state.update(totalGrabbedCount=0, remainingPackets=config["packetCount"], remainingCents=config["budgetCents"])
        return
    count, spent = conn.execute(
        """SELECT count(*),coalesce(sum(amount_cents),0) FROM red_packet_grabs
           WHERE project_id=? AND stage_uid=? AND round_id=?""", (*scope, config["id"])
    ).fetchone()
    state.update(totalGrabbedCount=count, remainingPackets=config["packetCount"] - count,
                 remainingCents=config["budgetCents"] - spent)


def live_pools(conn: Connection, project: Payload) -> Payload:
    """Expose live counters without writing the entire workspace for each grab."""
    states = (project.get("liveState") or {}).get("redPacketStateByStage", {})
    for uid, state in states.items():
        if state["phase"] == "raining":
            count_pool(conn, (project["id"], uid), state)
    return project


def identity(row: Row) -> Payload:
    return {"senderId": row["sender_id"], "senderName": row["sender_name"],
            "avatarText": row["avatar_text"], "avatarColor": row["avatar_color"]}


def leaderboard(conn: Connection, scope: Scope, rid: Optional[str] = None) -> list[Payload]:
    # The unique max(rowid) selects the latest avatar and breaks ties by first to reach the total.
    where = " AND round_id=?" if rid else ""
    rows = conn.execute(
        f"""SELECT sender_id,sender_name,avatar_text,avatar_color,sum(amount_cents) AS cents,
            count(*) AS grabs,max(rowid) AS last FROM red_packet_grabs
            WHERE project_id=? AND stage_uid=?{where} GROUP BY sender_id
            ORDER BY cents DESC,last ASC LIMIT ?""", (*scope, rid, TOP) if rid else (*scope, TOP)
    )
    return [dict(identity(row), rank=i, amountCents=row["cents"], grabCount=row["grabs"])
            for i, row in enumerate(rows, 1)]


def personal(conn: Connection, scope: Scope, rid: str, sender: str) -> Payload:
    count, total, hits, cents = conn.execute(
        """SELECT count(*),sum(amount_cents),sum(round_id=?),sum(CASE WHEN round_id=? THEN amount_cents END)
           FROM red_packet_grabs WHERE project_id=? AND stage_uid=? AND sender_id=?""",
        (rid, rid, *scope, sender),
    ).fetchone()
    return {"myRoundCount": hits or 0, "myRoundCents": cents or 0,
            "myTotalCount": count, "myTotalCents": total or 0}


def snapshot(conn: Connection, project: Payload, uid: str, state: Payload, sender: str = "") -> Payload:
    scope = project["id"], uid
    config = current(state)
    rid = config["id"]
    count_pool(conn, scope, state)
    rows = conn.execute(
        """SELECT * FROM red_packet_grabs WHERE project_id=? AND stage_uid=? AND round_id=?
           ORDER BY created_at DESC,rowid DESC LIMIT 12""", (*scope, rid)
    )
    recent = [dict(identity(row), id=row["id"], amountCents=row["amount_cents"],
                   isLucky=bool(row["is_lucky"]), createdAt=row["created_at"]) for row in rows]
    return {**state, "stageUid": uid, "serverNow": now_ms(), "updatedAt": project["updatedAt"],
            "currentRound": config, "recentGrabs": recent, "roundLeaderboard": leaderboard(conn, scope, rid),
            "overallLeaderboard": leaderboard(conn, scope), **(personal(conn, scope, rid, sender) if sender else {})}


def settle(conn: Connection, scope: Scope, state: Payload) -> None:
    rid = current(state)["id"]
    state["completedRoundIds"].append(rid)
    state["roundWinnersByRound"][rid] = leaderboard(conn, scope, rid)
    last = state["currentRoundIndex"] == len(state["rounds"]) - 1
    state["phase"] = "finished" if last else "round_ended"
    if last or state["rounds"][-1]["id"] in state["completedRoundIds"]:
        state["revealedWinners"] = [
            dict(w, participant={"id": w["senderId"], "values": {"name": w["senderName"]},
                                 "avatarText": w["avatarText"], "avatarColor": w["avatarColor"]})
            for w in leaderboard(conn, scope)
        ]


def select(state: Payload, action: Action, body: Control) -> None:
    index = body.roundIndex
    if action == "next-round":
        index = state["currentRoundIndex"] + 1
    elif body.roundId:
        index = next((i for i, r in enumerate(state["rounds"]) if r["id"] == body.roundId), None)
    if index is None or index >= len(state["rounds"]):
        raise ServiceError("没有该轮次，请选择已有轮次")
    state.update(currentRoundIndex=index, phase="idle", startedAt=None, goAt=None, endsAt=None)
    if action == "select-round" and current(state)["id"] in state["completedRoundIds"]:
        state["phase"] = "finished" if index == len(state["rounds"]) - 1 else "round_ended"


def start(conn: Connection, scope: Scope, project: Payload, state: Payload) -> None:
    if project["status"] == "ended":
        raise ServiceError("本场活动已结束")
    config = current(state)
    rid = config["id"]
    conn.execute("DELETE FROM red_packet_grabs WHERE project_id=? AND stage_uid=? AND round_id=?", (*scope, rid))
    state["roundWinnersByRound"].pop(rid, None)
    now = now_ms()
    state.update(phase="raining", startedAt=now, goAt=now + 3000, revealedWinners=[],
                 completedRoundIds=[key for key in state["completedRoundIds"] if key != rid],
                 endsAt=now + 3000 + config["durationSec"] * 1000)


def transition(conn: Connection, project: Payload, stage: Payload, action: Action, body: Control) -> Payload:
    scope = project["id"], stage["uid"]
    state = runtime(project, stage, reset=action == "reset")
    if action == "reset":
        conn.execute("DELETE FROM red_packet_grabs WHERE project_id=? AND stage_uid=?", scope)
        return state
    if action == "stop":
        if state["phase"] != "raining":
            raise ServiceError("当前没有正在进行的红包雨")
        settle(conn, scope, state)
        return state
    if not stage.get("enabled"):
        raise ServiceError("该红包雨环节已暂停")
    if state["phase"] == "raining":
        raise ServiceError("请先结束当前轮次")
    if action in ("next-round", "select-round"):
        select(state, action, body)
    if action == "start" or (action == "next-round" and body.autoStart):
        start(conn, scope, project, state)
    return state


def distribute(cents: int, packets: int) -> tuple[int, bool]:
    ceiling = min(cents * 2 // packets, cents - MIN_CENTS * (packets - 1))
    amount = cents if packets == 1 else MIN_CENTS + secrets.randbelow(ceiling - MIN_CENTS + 1)
    return amount, amount * packets * 5 >= cents * 8


def record(conn: Connection, scope: Scope, state: Payload, body: Grab, now: int) -> Payload:
    config = current(state)
    sender = body.senderId.strip()
    if not sender:
        raise ServiceError("请先签到参加红包雨")
    if (body.goAt is not None and body.goAt != state["goAt"]) or (body.roundId and body.roundId != config["id"]):
        raise ServiceError("轮次已变化，请参与当前轮次")
    if now < state["goAt"]:
        raise ServiceError("倒计时中，请稍候")
    count, last = conn.execute(
        """SELECT count(*),max(created_at) FROM red_packet_grabs
           WHERE project_id=? AND stage_uid=? AND round_id=? AND sender_id=?""",
        (*scope, config["id"], sender)
    ).fetchone()
    if count >= config["maxPerPlayer"]:
        raise ServiceError("本轮已达限抢次数，下一轮再来吧")
    if count and now - last < 300:
        raise ServiceError("点得太快啦，稍等一下再抢")
    count_pool(conn, scope, state)
    if state["remainingPackets"] <= 0:
        raise ServiceError("本轮红包已抢完")
    amount, lucky = distribute(state["remainingCents"], state["remainingPackets"])
    name = body.senderName.strip() or "现场嘉宾"
    key = uuid4().hex
    conn.execute(
        "INSERT INTO red_packet_grabs VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
        (key, *scope, config["id"], sender, name, body.avatarText or name[0], body.avatarColor or "bg-rose-500",
         amount, config["label"], int(lucky), now),
    )
    return {"id": key, "amountCents": amount, "isLucky": lucky,
            **personal(conn, scope, config["id"], sender)}


def persist(conn: Connection, project: Payload, uid: str, state: Payload) -> Payload:
    result = snapshot(conn, project, uid, state)
    save(conn, project)
    result["updatedAt"] = project["updatedAt"]
    return result


class RedPacketService:
    def __init__(self, path: Path):
        self.path = path

    def read(self, pid: str, uid: str, sender: str = "") -> Payload:
        with transaction(self.path) as conn:
            project = load(conn, pid)
            state = runtime(project, find_stage(project, uid))
            return snapshot(conn, project, uid, state, sender.strip())

    def control(self, pid: str, uid: str, action: Action, body: Control, user: Payload) -> tuple[Payload, str]:
        with transaction(self.path, write=True) as conn:
            project = load(conn, pid, user)
            state = transition(conn, project, find_stage(project, uid), action, body)
            result = persist(conn, project, uid, state)
            return {"redPacketState": state, "snapshot": result, "updatedAt": project["updatedAt"]}, revision(conn, user)

    def grab(self, pid: str, uid: str, body: Grab) -> tuple[Optional[Payload], Payload]:
        with transaction(self.path, write=True) as conn:
            project = load(conn, pid)
            stage = find_stage(project, uid)
            state = runtime(project, stage)
            now = now_ms()
            if state["phase"] != "raining" or not stage.get("enabled") or project["status"] == "ended":
                raise ServiceError("当前未开放抢红包")
            if now > state["endsAt"]:
                settle(conn, (pid, uid), state)
                return None, persist(conn, project, uid, state)
            reward = record(conn, (pid, uid), state, body, now)
            if state["remainingPackets"] == 1:
                settle(conn, (pid, uid), state)
                return reward, persist(conn, project, uid, state)
            return reward, snapshot(conn, project, uid, state)

    def deadlines(self) -> list[tuple[str, str, int]]:
        with transaction(self.path) as conn:
            result = []
            for pid, in conn.execute("SELECT id FROM projects"):
                states = (load(conn, pid).get("liveState") or {}).get("redPacketStateByStage", {})
                result.extend((pid, uid, s["endsAt"]) for uid, s in states.items() if s["phase"] == "raining")
            return result

    def expire(self, pid: str, uid: str, deadline: int) -> Optional[Payload]:
        with transaction(self.path, write=True) as conn:
            project = load(conn, pid)
            state = runtime(project, find_stage(project, uid))
            if state["phase"] != "raining" or state["endsAt"] != deadline or now_ms() <= deadline:
                return None
            settle(conn, (pid, uid), state)
            return persist(conn, project, uid, state)
