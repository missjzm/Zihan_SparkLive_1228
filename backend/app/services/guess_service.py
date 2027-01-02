from __future__ import annotations

import math
from decimal import Decimal
from pathlib import Path
from sqlite3 import Connection, Row
from typing import Literal, Optional
from uuid import uuid4

from pydantic import BaseModel, Field

from ..db import transaction
from ..schemas import Payload
from .join_service import current_stage, enabled_guess
from .lottery_service import excluded_ids
from .project_store import ServiceError, load, revision, now_ms, save

Action = Literal["start", "close", "reveal", "reset", "target"]
Scope = tuple[str, str]
CLOSED = "本轮收卷已截止，等待大屏开奖"


class ControlBody(BaseModel):
    targetNumber: Optional[str | float | int] = None


class Submission(BaseModel):
    senderId: str = Field(max_length=160)
    senderName: str = ""
    avatarText: str = ""
    avatarColor: str = Field("bg-violet-500", max_length=64)
    value: float = Field(strict=True)


def find_stage(project: Payload, uid: str) -> Payload:
    stage = next((s for s in project["stages"] if s.get("uid") == uid and enabled_guess(s)), None)
    if stage is None:
        raise ServiceError("未找到已启用的数字竞猜环节", 404)
    return stage


def active_stage(project: Payload) -> Optional[Payload]:
    stages = [s for s in project["stages"] if enabled_guess(s)]
    active = current_stage(project)
    if active in stages:
        return active
    states = (project.get("liveState") or {}).get("guessStateByStage", {})
    return next((s for s in stages if states.get(s["uid"], {}).get("phase") == "collecting"),
                stages[0] if stages else None)


def rules(stage: Payload) -> Payload:
    settings = stage.get("settings") or {}
    rounds = settings.get("rollRounds") or []
    prizes = settings.get("stagePrizes") or []
    count = sum(max(1, r["winnerCount"]) for r in rounds)
    count = count or max(1, stage.get("quota", settings.get("guessWinnerCount", 3)))
    prize = rounds[0].get("prizeName") if rounds else None
    prize = prize or (prizes[0].get("name") if prizes else None)
    target_mode = "live" if settings.get("guessTargetMode") == "live" else "preset"
    return {
        "stageUid": stage["uid"], "stageName": stage.get("name") or "数字竞猜",
        "prizeName": prize or stage.get("prizeLevel") or "惊喜奖品",
        "countdownSec": max(1, int(settings.get("countdownSec", 30))),
        "allowDecimal": bool(settings.get("guessAllowDecimal")),
        "maxDigitsPerPlayer": max(1, settings.get("guessMaxDigitsPerPlayer", 1)),
        "winnerCount": count,
        "targetMode": target_mode,
    }


def parse_target(raw: object, allow_decimal: Optional[bool] = None) -> float:
    if isinstance(raw, bool) or raw is None:
        raise ServiceError("请设置有效的目标数字")
    if isinstance(raw, str) and not raw.strip():
        raise ServiceError("请设置有效的目标数字")
    try:
        number = float(raw)
    except (ValueError, TypeError, OverflowError):
        raise ServiceError("请设置有效的目标数字")
    if not math.isfinite(number):
        raise ServiceError("请设置有效的目标数字")
    if allow_decimal is False and not number.is_integer():
        raise ServiceError("本轮仅允许输入整数目标数字")
    return number


def target(stage: Payload) -> float:
    raw = (stage.get("settings") or {}).get("guessTargetNumber", "618")
    return parse_target(raw)


def round_target(stage: Payload, state: Payload) -> Optional[float]:
    if state.get("lockedTarget") is not None:
        return float(state["lockedTarget"])
    if rules(stage)["targetMode"] == "live":
        return None
    try:
        return target(stage)
    except ServiceError:
        # Old rounds may predate locked targets. Only starting a round requires valid settings.
        return 618.0


def recalculate_gaps(conn: Connection, scope: Scope, goal: float) -> None:
    goal_dec = Decimal(str(goal))
    rows = conn.execute(
        "SELECT id, value FROM guess_submissions WHERE project_id=? AND stage_uid=?",
        scope,
    ).fetchall()
    for row in rows:
        gap = float(abs(Decimal(str(row["value"])) - goal_dec))
        if not math.isfinite(gap):
            raise ServiceError("目标数字与已提交数字差值超出可计算范围")
        conn.execute(
            "UPDATE guess_submissions SET gap=? WHERE id=?",
            (gap, row["id"]),
        )


def runtime(project: Payload, stage: Payload) -> Payload:
    live = project.get("liveState") or {}
    state = live.get("guessStateByStage", {}).get(stage["uid"])
    if state:
        return {**state, "submissions": []}
    return {"phase": "idle", "remainingSec": rules(stage)["countdownSec"], "submissions": []}


def persist(conn: Connection, project: Payload, uid: str, state: Payload) -> None:
    if not project.get("liveState"):
        project["liveState"] = {
            "activeSeqIdx": 0, "completedUids": [], "selectedRoundByStage": {},
            "rollingWinnersByStage": {}, "broadcastHistory": [],
        }
    project["liveState"].setdefault("guessStateByStage", {})[uid] = state
    save(conn, project)


def summary(conn: Connection, scope: Scope) -> Payload:
    row = conn.execute(
        """SELECT count(*) AS total, count(DISTINCT sender_id) AS players
           FROM guess_submissions WHERE project_id=? AND stage_uid=?""", scope
    ).fetchone()
    return {"totalSubmissions": row["total"], "uniquePlayers": row["players"]}


def spectrum(conn: Connection, scope: Scope, goal: Optional[float]) -> tuple[list[int], float]:
    # Six equal-width distance bands per side. Reserve the central peak for the target.
    if goal is None:
        rows = conn.execute(
            "SELECT value FROM guess_submissions WHERE project_id=? AND stage_uid=?", scope
        ).fetchall()
        counts = [0] * 13
        if rows:
            vals = sorted(float(r["value"]) for r in rows)
            center = vals[len(vals) // 2]
            span = max((abs(v - center) for v in vals), default=0.0) or 1.0
            for v in vals:
                diff = abs(v - center)
                if diff == 0:
                    continue
                band = min(5, int(diff / span * 6))
                counts[6 + (band + 1) if v > center else 6 - (band + 1)] += 1
        peak = max(counts) or 1
        bars = [round(90 * math.sqrt(n / peak)) for n in counts]
        bars[6] = 100
        return bars, 1.0
    span = conn.execute(
        "SELECT max(gap) FROM guess_submissions WHERE project_id=? AND stage_uid=?", scope
    ).fetchone()[0] or 1.0
    rows = conn.execute(
        """SELECT (value > ?) AS positive, min(5, CAST(gap / ? * 6 AS INTEGER)) AS band,
                  count(*) AS n FROM guess_submissions
           WHERE project_id=? AND stage_uid=? AND gap>0 GROUP BY positive, band""",
        (goal, span, *scope),
    )
    counts = [0] * 13
    for row in rows:
        offset = row["band"] + 1
        counts[6 + offset if row["positive"] else 6 - offset] = row["n"]
    peak = max(counts) or 1
    bars = [round(90 * math.sqrt(n / peak)) for n in counts]
    bars[6] = 100
    return bars, span


def feed_item(row: Row) -> Payload:
    return {
        "id": row["id"], "senderName": row["sender_name"], "avatarText": row["avatar_text"],
        "avatarColor": row["avatar_color"], "createdAt": row["created_at"],
    }


def history(conn: Connection, scope: Scope, sender: str) -> list[Row]:
    if not sender:
        return []
    return conn.execute(
        """SELECT value, created_at FROM guess_submissions
           WHERE project_id=? AND stage_uid=? AND sender_id=? ORDER BY created_at, rowid""",
        (*scope, sender),
    ).fetchall()


def snapshot(conn: Connection, project: Payload, stage: Payload, detailed: bool, sender: str = "") -> Payload:
    scope = project["id"], stage["uid"]
    state = runtime(project, stage)
    recent = conn.execute(
        """SELECT id, sender_name, avatar_text, avatar_color, created_at FROM guess_submissions
           WHERE project_id=? AND stage_uid=? ORDER BY created_at DESC, rowid DESC LIMIT ?""",
        (*scope, 20 if detailed else 15),
    )
    resolved_goal = round_target(stage, state)
    result = {
        **rules(stage), **summary(conn, scope), "hasStage": True, "phase": state["phase"],
        "hasTargetNumber": resolved_goal is not None,
        "updatedAt": project["updatedAt"], "serverNow": now_ms(),
        "isCurrentStage": stage is current_stage(project), "endsAt": state.get("endsAt"),
        "mySubmissions": [r["value"] for r in history(conn, scope, sender)],
        "recentFeed": [feed_item(r) for r in recent],
    }
    if detailed:
        result["bars"] = spectrum(conn, scope, resolved_goal)[0]
    if state["phase"] == "revealed":
        result.update(targetNumber=resolved_goal, revealedWinners=state.get("revealedWinners") or [])
    return result


def rank(conn: Connection, project: Payload, stage: Payload) -> list[Payload]:
    rows = conn.execute(
        """SELECT * FROM guess_submissions WHERE project_id=? AND stage_uid=?
           ORDER BY gap ASC, created_at ASC, rowid ASC""", (project["id"], stage["uid"]),
    )
    best: dict[str, Row] = {}
    for row in rows:
        best.setdefault(row["sender_id"], row)
    excluded = excluded_ids(project, stage, "")
    eligible = [r for sender, r in best.items() if sender not in excluded]
    return [{
        "id": r["id"], "value": r["value"], "gap": r["gap"],
        "participant": {
            "id": r["sender_id"], "avatarText": r["avatar_text"], "avatarColor": r["avatar_color"],
            "values": {"name": r["sender_name"]},
        },
    } for r in eligible[:rules(stage)["winnerCount"]]]


def transition(
    conn: Connection,
    project: Payload,
    stage: Payload,
    action: Action,
    body: Optional[ControlBody] = None,
) -> bool:
    previous = runtime(project, stage)
    phase = previous["phase"]
    cfg = rules(stage)
    scope: Scope = (project["id"], stage["uid"])

    if action == "target":
        if phase == "revealed":
            raise ServiceError("本轮已开奖，无法修改目标数字")
        if body is None or body.targetNumber is None:
            raise ServiceError("请输入目标数字")
        goal = parse_target(body.targetNumber, cfg["allowDecimal"])
        recalculate_gaps(conn, scope, goal)
        state = {**previous, "lockedTarget": goal, "submissions": []}
        persist(conn, project, stage["uid"], state)
        return True

    if action == "close" and phase in ("closed", "revealed"):
        return False
    if action == "reveal" and phase == "revealed":
        return False
    state: Payload = {"phase": "closed", "remainingSec": 0, "submissions": []}
    if action in ("start", "reset"):
        if action == "start":
            if project["status"] == "ended":
                raise ServiceError("本场活动已结束")
            if body is not None and body.targetNumber is not None:
                state["lockedTarget"] = parse_target(body.targetNumber, cfg["allowDecimal"])
            elif cfg["targetMode"] == "preset":
                state["lockedTarget"] = target(stage)
            elif previous.get("lockedTarget") is not None and phase == "idle":
                state["lockedTarget"] = float(previous["lockedTarget"])
        conn.execute("DELETE FROM guess_submissions WHERE project_id=? AND stage_uid=?", scope)
        seconds = cfg["countdownSec"]
        state.update(phase="idle", remainingSec=seconds)
        if action == "start":
            state.update(phase="collecting", endsAt=now_ms() + seconds * 1000)
    else:
        if phase == "idle":
            raise ServiceError("请先开启竞猜")
        goal = round_target(stage, previous)
        if body is not None and body.targetNumber is not None:
            goal = parse_target(body.targetNumber, cfg["allowDecimal"])
            recalculate_gaps(conn, scope, goal)
        if goal is not None:
            state["lockedTarget"] = goal
    if action == "reveal":
        if phase != "closed":
            raise ServiceError("请先停止收卷再开奖")
        if state.get("lockedTarget") is None:
            raise ServiceError("请先输入目标数字再开奖公布")
        recalculate_gaps(conn, scope, float(state["lockedTarget"]))
        state.update(phase="revealed", revealedWinners=rank(conn, project, stage))
    persist(conn, project, stage["uid"], state)
    return True


def record(
    conn: Connection,
    scope: Scope,
    stage: Payload,
    body: Submission,
    now: int,
    goal: Optional[float],
) -> tuple[Payload, Payload]:
    config = rules(stage)
    sender = body.senderId.strip()
    if not sender:
        raise ServiceError("请先签到参加竞猜")
    if not math.isfinite(body.value):
        raise ServiceError("请输入有限数字")
    if not config["allowDecimal"] and not body.value.is_integer():
        raise ServiceError("本轮仅允许提交整数")
    previous = history(conn, scope, sender)
    if len(previous) >= config["maxDigitsPerPlayer"]:
        raise ServiceError("本轮提交次数已达上限")
    if previous and now - previous[-1]["created_at"] < 500:
        raise ServiceError("提交过快，请稍后再试", 429)
    if goal is not None:
        gap = float(abs(Decimal(str(body.value)) - Decimal(str(goal))))
        if not math.isfinite(gap):
            raise ServiceError("数字超出可计算范围")
    else:
        gap = 0.0
    name = body.senderName.strip()[:48] or "现场嘉宾"
    color = body.avatarColor.strip()
    if not color.startswith("bg-") or len(color.split()) != 1:
        color = "bg-violet-500"
    item = {"id": uuid4().hex, "senderName": name, "createdAt": now,
            "avatarText": body.avatarText.strip()[:4] or name[0], "avatarColor": color}
    conn.execute(
        """INSERT INTO guess_submissions
           (id,project_id,stage_uid,sender_id,sender_name,avatar_text,avatar_color,value,gap,created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?)""",
        (item["id"], *scope, sender, name, item["avatarText"], item["avatarColor"], body.value, gap, now),
    )
    bars, span = spectrum(conn, scope, goal)
    mine = [r["value"] for r in previous] + [body.value]
    proximity = 0.5 if goal is None else round(1 - gap / span, 1)
    event = {"type": "GUESS_SUBMISSION", **summary(conn, scope), "bars": bars,
             "submission": {**item, "proximity": proximity}}
    return {"submission": {**item, "senderId": sender, "value": body.value}, "mySubmissions": mine,
            "remainingAttempts": config["maxDigitsPerPlayer"] - len(mine)}, event


class GuessService:
    def __init__(self, path: Path) -> None:
        self.path = path

    def read(self, pid: str, uid: Optional[str], sender: str, detailed: bool = False) -> Payload:
        with transaction(self.path) as conn:
            project = load(conn, pid)
            stage = active_stage(project) if uid is None else find_stage(project, uid)
            if stage is None:
                return {"hasStage": False, "isCurrentStage": False, "serverNow": now_ms()}
            return snapshot(conn, project, stage, detailed, sender)

    def control(
        self,
        pid: str,
        uid: str,
        action: Action,
        user: Payload,
        body: Optional[ControlBody] = None,
    ) -> tuple[Payload, str, bool]:
        with transaction(self.path, write=True) as conn:
            project = load(conn, pid, user)
            stage = find_stage(project, uid)
            changed = transition(conn, project, stage, action, body)
            result = {"updatedAt": project["updatedAt"], "guessState": runtime(project, stage),
                      "snapshot": snapshot(conn, project, stage, True)}
            return result, revision(conn, user), changed

    def submit(self, pid: str, uid: str, body: Submission) -> tuple[Optional[Payload], Payload]:
        with transaction(self.path, write=True) as conn:
            project = load(conn, pid)
            if project["status"] == "ended":
                raise ServiceError("本场活动已结束，无法提交")
            stage = find_stage(project, uid)
            if stage is not current_stage(project):
                raise ServiceError("当前主屏未开放该竞猜环节")
            state = runtime(project, stage)
            if state["phase"] != "collecting":
                raise ServiceError(CLOSED if state["phase"] == "closed" else "本轮暂未开放收卷")
            now = now_ms()
            ends_at = state.get("endsAt") or 0
            if now >= ends_at:
                transition(conn, project, stage, "close")
                # Return normally to commit the close before the router emits HTTP 400.
                return None, {"type": "GUESS_STATE", **snapshot(conn, project, stage, True)}
            result, event = record(conn, (pid, uid), stage, body, now, round_target(stage, state))
            return result, {**event, "stageUid": uid, "endsAt": ends_at}
