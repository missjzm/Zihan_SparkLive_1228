from __future__ import annotations

from pathlib import Path
from sqlite3 import Connection, Row
from typing import Literal, Optional
from zlib import crc32

from pydantic import BaseModel, Field

from ..db import transaction
from ..schemas import Payload
from .join_service import current_stage, enabled_race
from .lottery_service import excluded_ids
from .project_store import ServiceError, load, revision, now_ms, save

Action = Literal["start", "finish", "reset"]
Scope = tuple[str, str]
FINISHED = "本轮赛马已冲线结束"
TICK_MS = 150
ORDERED = """SELECT rowid,* FROM race_entries WHERE project_id=? AND stage_uid=?
             ORDER BY score DESC, updated_at ASC, rowid ASC"""


class Shake(BaseModel):
    senderId: str = Field(min_length=1, max_length=160)
    senderName: str = Field(max_length=160)
    avatarText: Optional[str] = None
    avatarColor: Optional[str] = Field(None, max_length=64)
    delta: int = Field(strict=True, ge=1, le=20)
    goAt: Optional[int] = None
    expectedScore: Optional[int] = Field(None, ge=0)


def find_stage(project: Payload, uid: Optional[str]) -> Optional[Payload]:
    stages = [s for s in project["stages"] if enabled_race(s)]
    if uid is None:
        current = current_stage(project)
        return current if current in stages else next(iter(stages), None)
    stage = next((s for s in stages if s["uid"] == uid), None)
    if not stage:
        raise ServiceError("未找到已启用的赛马环节", 404)
    return stage


def idle(stage: Payload) -> Payload:
    settings = stage.get("settings") or {}
    duration = max(1, int(settings.get("countdownSec") or 30))
    count = max(1, int(stage.get("quota") or 3))
    return {"phase": "idle", "durationSec": duration, "targetScore": max(60, duration * 6),
            "winnerCount": count}


def runtime(project: Payload, stage: Payload) -> Payload:
    live = project.get("liveState") or {}
    state = live.get("raceStateByStage", {}).get(stage["uid"])
    return state if state and state["phase"] != "idle" else idle(stage)


def entry(row: Row, rank: int, target: int) -> Payload:
    return {
        "senderId": row["sender_id"], "senderName": row["sender_name"],
        "avatarText": row["avatar_text"], "avatarColor": row["avatar_color"],
        "horseIdx": row["horse_idx"], "score": row["score"], "rank": rank,
        "progressPct": min(100, round(row["score"] * 100 / target, 2)),
        "speedTier": sum(row["peak_cps"] >= threshold for threshold in (4, 9, 15)),
    }


def board(conn: Connection, scope: Scope, state: Payload) -> Payload:
    rows = conn.execute(ORDERED + " LIMIT 8", scope).fetchall()
    count, total = conn.execute(
        "SELECT count(*),sum(score) FROM race_entries WHERE project_id=? AND stage_uid=?", scope
    ).fetchone()
    return {
        "leaderboard": [entry(row, i, state["targetScore"]) for i, row in enumerate(rows, 1)],
        "leaderName": rows[0]["sender_name"] if rows else "",
        "totalRacers": count, "totalShakes": total or 0,
    }


def lookup(conn: Connection, scope: Scope, sender: str) -> Optional[Row]:
    return conn.execute(
        "SELECT rowid,* FROM race_entries WHERE project_id=? AND stage_uid=? AND sender_id=?",
        (*scope, sender),
    ).fetchone()


def personal(conn: Connection, scope: Scope, sender: str, state: Payload) -> Payload:
    row = lookup(conn, scope, sender) if sender else None
    if not row:
        return {"myEntry": None, "myRank": None, "gapToFirst": None}
    ahead, best = conn.execute(
        """SELECT count(*),max(score) FROM race_entries WHERE project_id=? AND stage_uid=?
           AND (score>? OR (score=? AND (updated_at,rowid)<(?,?)))""",
        (*scope, row["score"], row["score"], row["updated_at"], row["rowid"]),
    ).fetchone()
    return {"myEntry": entry(row, ahead + 1, state["targetScore"]), "myRank": ahead + 1,
            "gapToFirst": (best or row["score"]) - row["score"]}


def snapshot(conn: Connection, project: Payload, stage: Payload, sender: str = "") -> Payload:
    scope = project["id"], stage["uid"]
    state = runtime(project, stage)
    return {
        **state, **board(conn, scope, state), **personal(conn, scope, sender, state),
        "hasStage": True, "isCurrentStage": stage is current_stage(project),
        "stageUid": stage["uid"], "stageName": stage.get("name") or "疯狂摇一摇赛马",
        "updatedAt": project["updatedAt"], "serverNow": now_ms(),
    }


def settle(conn: Connection, project: Payload, stage: Payload, state: Payload) -> Payload:
    if state["phase"] == "finished":
        return state
    if state["phase"] != "racing":
        raise ServiceError("请先开始赛马")
    excluded = excluded_ids(project, stage, "")
    winners = []
    for rank, row in enumerate(conn.execute(ORDERED, (project["id"], stage["uid"])), 1):
        if row["sender_id"] in excluded:
            continue
        winners.append({
            **entry(row, rank, state["targetScore"]),
            "participant": {"id": row["sender_id"], "avatarText": row["avatar_text"],
                            "avatarColor": row["avatar_color"], "values": {"name": row["sender_name"]}},
        })
        if len(winners) == state["winnerCount"]:
            break
    state.update(phase="finished", revealedWinners=winners)
    save(conn, project)
    return state


def transition(conn: Connection, project: Payload, stage: Payload, action: Action) -> Payload:
    if action == "finish":
        return settle(conn, project, stage, runtime(project, stage))
    uid = stage["uid"]
    state = idle(stage)
    if action == "start":
        if project["status"] == "ended":
            raise ServiceError("本场活动已结束")
        go = now_ms() + 3000
        state.update(phase="racing", goAt=go, endsAt=go + state["durationSec"] * 1000)
    conn.execute("DELETE FROM race_entries WHERE project_id=? AND stage_uid=?", (project["id"], uid))
    if not project.get("liveState"):
        project["liveState"] = {
            "activeSeqIdx": 0, "completedUids": [], "selectedRoundByStage": {},
            "rollingWinnersByStage": {}, "guessStateByStage": {}, "broadcastHistory": [],
        }
    project["liveState"].setdefault("raceStateByStage", {})[uid] = state
    save(conn, project)
    return state


def accumulate(conn: Connection, scope: Scope, sender: str, body: Shake, now: int) -> int:
    previous = lookup(conn, scope, sender)
    # A retried packet whose reply was lost cannot apply twice.
    if body.expectedScore is not None and body.expectedScore != (previous["score"] if previous else 0):
        return 0
    elapsed = max(0, now - previous["updated_at"]) if previous else 500
    accepted = min(body.delta, elapsed * 24 // 1000)
    if not accepted:
        # No minimum per request: repeated packets cannot create points or starve the clock.
        return 0
    name = body.senderName.strip()[:48] or "现场骑手"
    avatar = (body.avatarText or "").strip()[:4] or name[0]
    color = (body.avatarColor or "").strip()
    if not color.startswith("bg-") or len(color.split()) != 1:
        color = "bg-amber-500"
    conn.execute(
        """INSERT INTO race_entries
           (project_id,stage_uid,sender_id,sender_name,avatar_text,avatar_color,horse_idx,score,peak_cps,updated_at)
           VALUES (?,?,?,?,?,?,?,?,?,?)
           ON CONFLICT(project_id,stage_uid,sender_id) DO UPDATE SET
             score=score+excluded.score, peak_cps=max(peak_cps,excluded.peak_cps), updated_at=excluded.updated_at""",
        (*scope, sender, name, avatar, color, crc32(sender.encode()) % 10, accepted, accepted * 1000 / elapsed, now),
    )
    return accepted


def validate(project: Payload, stage: Payload, body: Shake, now: int) -> Payload:
    if project["status"] == "ended":
        raise ServiceError("本场活动已结束")
    if stage is not current_stage(project):
        raise ServiceError("当前主屏未开放该赛马环节")
    state = runtime(project, stage)
    if state["phase"] != "racing":
        raise ServiceError(FINISHED if state["phase"] == "finished" else "本轮赛马尚未开始")
    if body.goAt is not None and body.goAt != state["goAt"]:
        raise ServiceError("赛马轮次已更换")
    if now < state["goAt"]:
        raise ServiceError("即将发令起跑，请稍候")
    return state


class RaceService:
    def __init__(self, path: Path) -> None:
        self.path = path
        # BEGIN IMMEDIATE serializes updates to this per-server broadcast cursor.
        self.last_tick: dict[Scope, tuple[int, str]] = {}

    def read(self, pid: str, uid: Optional[str], sender: str) -> Payload:
        with transaction(self.path) as conn:
            project = load(conn, pid)
            stage = find_stage(project, uid)
            if not stage:
                return {"hasStage": False, "isCurrentStage": False, "serverNow": now_ms()}
            return snapshot(conn, project, stage, sender.strip())

    def control(self, pid: str, uid: str, action: Action, user: Payload) -> tuple[Payload, str, bool]:
        with transaction(self.path, write=True) as conn:
            project = load(conn, pid, user)
            stage = find_stage(project, uid)
            before = project["updatedAt"]
            state = transition(conn, project, stage, action)
            self.last_tick.pop((pid, uid), None)
            result = {"updatedAt": project["updatedAt"], "raceState": state,
                      "snapshot": snapshot(conn, project, stage)}
            return result, revision(conn, user), before != project["updatedAt"]

    def tick(self, conn: Connection, scope: Scope, state: Payload, now: int) -> Optional[Payload]:
        leader = conn.execute(ORDERED + " LIMIT 1", scope).fetchone()["sender_id"]
        stamp, old = self.last_tick.get(scope, (0, ""))
        changed = bool(old and leader != old)
        if old and not changed and now - stamp < TICK_MS:
            return None
        self.last_tick[scope] = now, leader
        return {"type": "RACE_TICK", "stageUid": scope[1], "goAt": state["goAt"],
                **board(conn, scope, state), "leadChanged": changed, "serverNow": now}

    def flush_tick(self, scope: Scope, go_at: int) -> Optional[Payload]:
        # No further shake is required to publish the last packet in a throttle window.
        with transaction(self.path, write=True) as conn:
            now = now_ms()
            cursor = self.last_tick.get(scope)
            if not cursor or now - cursor[0] < TICK_MS:
                return None
            project = load(conn, scope[0])
            stage = find_stage(project, scope[1])
            state = runtime(project, stage)
            if state.get("goAt") != go_at or state["phase"] != "racing" or now >= state["endsAt"]:
                return None
            return self.tick(conn, scope, state, now)

    def shake(self, pid: str, uid: str, body: Shake) -> tuple[Optional[Payload], Optional[Payload]]:
        scope = pid, uid
        sender = body.senderId.strip()
        if not sender:
            raise ServiceError("请先签到参加赛马")
        with transaction(self.path, write=True) as conn:
            project = load(conn, pid)
            stage = find_stage(project, uid)
            now = now_ms()
            state = validate(project, stage, body, now)
            if now >= state["endsAt"]:
                settle(conn, project, stage, state)
                self.last_tick.pop(scope, None)
                return None, {"type": "RACE_STATE", **snapshot(conn, project, stage)}
            delta = accumulate(conn, scope, sender, body, now)
            event = self.tick(conn, scope, state, now) if delta else None
            return {**personal(conn, scope, sender, state), "acceptedDelta": delta,
                    "serverNow": now, "goAt": state["goAt"]}, event

    def deadlines(self) -> list[tuple[str, str, int]]:
        """Recover in-flight races after a process restart."""
        with transaction(self.path) as conn:
            result = []
            for pid, in conn.execute("SELECT id FROM projects"):
                project = load(conn, pid)
                states = (project.get("liveState") or {}).get("raceStateByStage", {})
                result.extend((pid, uid, state["endsAt"]) for uid, state in states.items()
                              if state.get("phase") == "racing")
            return result

    def expire(self, pid: str, uid: str, deadline: int) -> Optional[Payload]:
        with transaction(self.path, write=True) as conn:
            project = load(conn, pid)
            stage = find_stage(project, uid)
            state = runtime(project, stage)
            if state["phase"] != "racing" or state["endsAt"] != deadline or now_ms() < deadline:
                return None
            settle(conn, project, stage, state)
            self.last_tick.pop((pid, uid), None)
            return {"type": "RACE_STATE", **snapshot(conn, project, stage)}
