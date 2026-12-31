from __future__ import annotations

import secrets
from datetime import date
from pathlib import Path
from typing import Optional
from uuid import uuid4

from ..db import transaction
from ..schemas import Join, Joined, Payload
from .danmaku_service import settings
from .project_store import ServiceError, load, save

COLORS = ("bg-emerald-500", "bg-sky-500", "bg-violet-500", "bg-amber-500", "bg-rose-500")


def join_mode(roster: Payload) -> str:
    enabled = roster.get("scanJoinConfig", {}).get("enabled", False)
    return roster.get("joinMode") or ("both" if enabled else "excel")


def enabled_guess(stage: Payload) -> bool:
    return bool(stage.get("enabled") and (
        stage.get("moduleId") == "number-guess" or "竞猜" in (stage.get("play") or "")
    ))


def current_stage(project: Payload) -> Optional[Payload]:
    stages = [s for s in project["stages"] if s.get("runMode") == "sequential"]
    index = (project.get("liveState") or {}).get("activeSeqIdx", 0)
    return stages[max(0, min(index, len(stages) - 1))] if stages else None


def enabled_race(stage: Payload) -> bool:
    play = stage.get("play") or ""
    return bool(stage.get("enabled") and (
        stage.get("moduleId") == "shake-horse" or "赛马" in (stage.get("name") or "") + play
        or "摇一摇竞速" in play
    ))


def is_red_packet_stage(stage: Payload) -> bool:
    return stage.get("moduleId") == "red-packet-rain" or "红包" in (
        (stage.get("play") or "") + (stage.get("name") or "")
    )


def join_info(project: Payload) -> Payload:
    """Only send information used to render the public join form."""
    enabled, audit = settings(project)
    active = current_stage(project) or {}
    packets = [s for s in project["stages"] if s.get("enabled") and is_red_packet_stage(s)]
    packet = active if active in packets else next(iter(packets), {})
    game = "race" if enabled_race(active) else "guess" if enabled_guess(active) else None
    roster = project["roster"]
    config = roster.get("scanJoinConfig", {})
    mode = join_mode(roster)
    excel = len(roster["members"]) if mode in ("excel", "both") else 0
    scanned = len(roster.get("wechatMembers", [])) if mode != "excel" else 0
    key = config.get("authFieldKey") or "empNo"
    return {
        "id": project["id"], "title": project["title"], "status": project["status"],
        "hasHorseRace": any(enabled_race(stage) for stage in project["stages"]),
        "hasRedPacket": bool(packets), "redPacketStageUid": packet.get("uid"),
        "activeGame": "red-packet" if active in packets else game,
        "hasNumberGuess": any(enabled_guess(stage) for stage in project["stages"]),
        "danmakuEnabled": enabled, "danmakuAuditMode": audit,
        "joinMode": mode, "totalHeadcount": excel + scanned,
        "stageCount": sum(bool(stage.get("enabled")) for stage in project["stages"]),
        "requireNickname": bool(config.get("requireNickname")),
        "authMode": config.get("authMode", "none"),
        "authLabel": next((f["label"] for f in roster["fields"] if f["key"] == key), "编号"),
    }


def whitelist(roster: Payload, query: str) -> Joined:
    key = query.strip().casefold()
    if not key:
        raise ServiceError("请输入您的姓名、编号或手机号进行名单核验")
    for member in roster["members"]:
        values = member["values"]
        if key not in (v.strip().casefold() for v in values.values()):
            continue
        name = values.get("name") or next(iter(values.values()), "") or "特邀嘉宾"
        department = values.get("department")
        subtitle = f"{department} · 名单核验通过" if department else "预设名单核验通过"
        return Joined(displayName=name, subtitle=subtitle, joinedDate=date.today().isoformat(),
                      participantId=member["id"], avatarColor=member.get("avatarColor") or COLORS[2])
    raise ServiceError("未在预设名单中匹配到您的信息，请联系活动主办方核实")


def authenticate(roster: Payload, body: Join) -> None:
    config = roster.get("scanJoinConfig", {})
    if body.mode == "code":
        expected = (roster.get("eventJoinCode") or "XR2027").strip().upper()
        if not expected or body.joinCode.strip().upper() != expected:
            raise ServiceError("活动代码不正确，请核对后重新输入")
    if config.get("requireNickname") and not body.nickname.strip():
        raise ServiceError("本场活动要求填写参与昵称")
    value = body.authInput.strip()
    if config.get("authMode") == "password":
        if not value or value != (config.get("authPassword") or "").strip():
            raise ServiceError("身份认证密码不正确，请重试")
    if config.get("authMode") == "field":
        key = config.get("authFieldKey") or "empNo"
        label = next((f["label"] for f in roster["fields"] if f["key"] == key), "认证字段")
        if not value:
            raise ServiceError(f"请输入您的「{label}」完成身份核验")
        if not any(m["values"].get(key, "").strip().casefold() == value.casefold()
                   for m in roster["members"]):
            raise ServiceError(f"未在名单中找到对应的「{label}」记录")


def join(path: Path, project_id: str, body: Join) -> Joined:
    with transaction(path, write=True) as conn:
        project = load(conn, project_id)
        if project["status"] == "ended":
            raise ServiceError("本场活动已结束，无法继续签到加入")
        roster = project["roster"]
        if body.mode != join_mode(roster):
            raise ServiceError("活动加入方式已变更，请刷新后重试")
        if body.mode == "excel":
            return whitelist(roster, body.excelQuery)
        authenticate(roster, body)
        members = roster.setdefault("wechatMembers", [])
        name = body.nickname.strip() or f"现场嘉宾_{len(members) + 1}"
        today = date.today().isoformat()
        members.insert(0, {
            "id": f"wx-{uuid4().hex}", "nickname": name, "avatarText": name[0],
            "avatarColor": COLORS[len(members) % len(COLORS)],
            "openId": f"o{secrets.token_hex(2).upper()}****{secrets.token_hex(2).upper()}",
            "joinedDate": today, "answers": {},
        })
        project["expectedHeadcount"] = len(roster["members"]) + len(members)
        save(conn, project)
        subtitle = "活动码验证通过" if body.mode == "code" else "已成功加入现场互动奖池"
        return Joined(displayName=name, subtitle=subtitle, joinedDate=today,
                      participantId=members[0]["id"], avatarColor=members[0]["avatarColor"])


def display_project(project: Payload) -> Payload:
    """Keep the screen layout and live results, with only on-screen participant fields."""
    roster = project.get("roster") or {}
    fields = {"name"}
    for stage in project.get("stages", []):
        config = stage.get("settings") or {}
        fields.update(config.get("displayFieldKeys") or [])
        fields.update(config.get("winDisplayFieldKeys") or [])
    for field in roster.get("fields", []):
        if field.get("showInActivity") or field.get("showOnWin"):
            fields.add(field["key"])
    fields.difference_update(f["key"] for f in roster.get("fields", []) if f.get("masked"))
    return screen_data(project, fields)


def screen_data(value: object, fields: set[str]):
    if isinstance(value, list):
        return [screen_data(item, fields) for item in value]
    if not isinstance(value, dict):
        return value
    hidden = {"ownerId", "projectNote", "authPassword", "eventJoinCode", "openId", "password",
              "guessTargetNumber", "lockedTarget", "submissions", "passwordHash", "token"}
    result = {}
    for key, child in value.items():
        if key in hidden:
            continue
        if key in ("values", "answers") and isinstance(child, dict):
            child = {k: v for k, v in child.items() if k in fields}
        result[key] = screen_data(child, fields)
    return result
