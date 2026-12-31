from __future__ import annotations

import json
import secrets
from pathlib import Path
from uuid import uuid4

from ..db import transaction
from ..schemas import Draw, DrawResult, Payload
from .join_service import join_mode
from .project_store import ServiceError, load, require_project, revision, save

ALGORITHM = "python-secrets-fisher-yates"


def participants(roster: Payload) -> list[Payload]:
    mode = join_mode(roster)
    people = list(roster["members"]) if mode in ("excel", "both") else []
    if mode == "excel":
        return people
    for member in roster.get("wechatMembers", []):
        people.append({
            "id": member["id"], "avatarText": member.get("avatarText") or member["nickname"][0],
            "values": {"name": member["nickname"], "department": "扫码加入",
                       "empNo": member["openId"], "phone": "", **member.get("answers", {})},
        })
    return people


def excluded_ids(project: Payload, target: Payload, round_id: str) -> set[str]:
    no_repeat = project.get("globalNoRepeat", project.get("noRepeat", True))
    if not no_repeat or (target.get("settings") or {}).get("repeatWinPolicy") == "allow":
        return set()
    live = project.get("liveState", {})
    excluded: set[str] = set()
    for stage in project["stages"]:
        uid = stage.get("uid")
        same = uid == target["uid"]
        if not same and (stage.get("settings") or {}).get("repeatWinPolicy") == "exclude":
            continue
        rounds = live.get("rollingWinnersByStage", {}).get(uid, {})
        # A deliberate redraw replaces this round, just like getExcludedWinnerIdsForStage.
        for rid, winners in rounds.items():
            if not same or rid != round_id:
                excluded.update(w["id"] for w in winners)
        guess = live.get("guessStateByStage", {}).get(uid, {})
        if not same and guess.get("phase") == "revealed":
            excluded.update(w["participant"]["id"] for w in guess.get("revealedWinners", []))
        packets = live.get("redPacketStateByStage", {}).get(uid, {})
        if not same:
            excluded.update(w["participant"]["id"] for w in packets.get("revealedWinners", []))
        race = live.get("raceStateByStage", {}).get(uid, {})
        if not same and race.get("phase") == "finished":
            excluded.update(w["participant"]["id"] for w in race.get("revealedWinners", []))
    return excluded


def candidate_pool(project: Payload, stage: Payload, rid: str, body: Draw) -> list[Payload]:
    excluded = excluded_ids(project, stage, rid)
    allowed = set(body.candidateIds) if body.candidateIds is not None else None
    if allowed is None and body.eligiblePool is not None:
        allowed = {p.get("id") for p in body.eligiblePool}
    pool = {p["id"]: p for p in participants(project["roster"])
            if p["id"] not in excluded and (allowed is None or p["id"] in allowed)}
    if not pool:
        raise ServiceError("本轮已无符合条件的候选人，请检查名单和重复中奖设置")
    return list(pool.values())


def round_limit(project: Payload, stage: Payload, rid: str) -> int:
    rounds = stage.get("settings", {}).get("rollRounds")
    if rounds:
        limits = {r["id"]: r["winnerCount"] for r in rounds}
    elif project.get("prizePool"):
        limits = {f"round-{p['id']}": 3 - i for i, p in enumerate(project["prizePool"][:3])}
    else:
        limits = {"round-1": 3, "round-2": 1}
    if rid not in limits:
        raise ServiceError("未找到该抽奖轮次", 404)
    return max(1, limits[rid])


def shuffle(pool: list[Payload]) -> None:
    for i in range(len(pool) - 1, 0, -1):
        j = secrets.randbelow(i + 1)
        pool[i], pool[j] = pool[j], pool[i]


def draw(path: Path, pid: str, uid: str, rid: str, body: Draw, user: Payload) -> tuple[DrawResult, str]:
    with transaction(path, write=True) as conn:
        project = load(conn, pid, user)
        stage = next((s for s in project["stages"] if s["uid"] == uid), None)
        if not stage or (stage["moduleId"] != "roll-lottery" and "滚动" not in stage.get("play", "")):
            raise ServiceError("未找到该滚动抽奖环节", 404)
        if not stage.get("enabled"):
            raise ServiceError("该滚动抽奖环节已暂停")
        limit = round_limit(project, stage, rid)
        pool = candidate_pool(project, stage, rid, body)
        shuffle(pool)
        winners = pool[:min(body.targetCount, limit)]
        live = project.setdefault("liveState", {
            "activeSeqIdx": 0, "completedUids": [], "selectedRoundByStage": {},
            "guessStateByStage": {}, "broadcastHistory": [],
        })
        live.setdefault("rollingWinnersByStage", {}).setdefault(uid, {})[rid] = winners
        save(conn, project)
        audit_id = uuid4().hex
        conn.execute(
            """INSERT INTO draw_audit_logs(id, project_id, stage_uid, round_id, pool_size,
               winner_count, winner_ids_json, algorithm, created_at) VALUES (?,?,?,?,?,?,?,?,?)""",
            (audit_id, pid, uid, rid, len(pool), len(winners),
             json.dumps([w["id"] for w in winners]), ALGORITHM, project["updatedAt"]),
        )
        return DrawResult(winners=winners, auditLogId=audit_id, poolSize=len(pool),
                          winnerCount=len(winners), algorithm=ALGORITHM, drawnAt=project["updatedAt"]), revision(conn, user)


def logs(path: Path, project_id: str, user: Payload) -> list[Payload]:
    with transaction(path) as conn:
        require_project(conn, project_id, user)
        rows = conn.execute(
            "SELECT * FROM draw_audit_logs WHERE project_id=? ORDER BY created_at DESC, rowid DESC",
            (project_id,),
        )
        return [{
            "id": r["id"], "projectId": r["project_id"], "stageUid": r["stage_uid"],
            "roundId": r["round_id"], "poolSize": r["pool_size"], "winnerCount": r["winner_count"],
            "winnerIds": json.loads(r["winner_ids_json"]), "algorithm": r["algorithm"],
            "createdAt": r["created_at"],
        } for r in rows]
