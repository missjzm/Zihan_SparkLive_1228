from __future__ import annotations

from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

Payload = dict[str, Any]


class Project(BaseModel):
    model_config = ConfigDict(extra="allow")
    id: str = Field(min_length=1)
    title: str
    status: Literal["preparing", "live", "ended"] = "preparing"


class Active(BaseModel):
    activeId: str


class Workspace(Active):
    projects: list[Project]


class Join(BaseModel):
    mode: Literal["excel", "wechat", "both", "code"]
    nickname: str = ""
    joinCode: str = ""
    authInput: str = ""
    excelQuery: str = ""


class Joined(BaseModel):
    displayName: str
    subtitle: str
    joinedDate: str
    participantId: Optional[str] = None
    avatarColor: Optional[str] = None


class Draw(BaseModel):
    targetCount: int = Field(gt=0)
    candidateIds: Optional[list[str]] = None
    eligiblePool: Optional[list[Payload]] = None


class DrawResult(BaseModel):
    winners: list[Payload]
    auditLogId: str
    poolSize: int
    winnerCount: int
    algorithm: str
    drawnAt: int


class RollingFrame(BaseModel):
    projectId: str
    stageUid: str
    roundId: str
    isRolling: bool
    rollTick: int
    intervalMs: Optional[int] = Field(None, ge=16)
    startedAt: Optional[int] = None
    sourceId: Optional[str] = None


class ParsedRosterResult(BaseModel):
    roster: Payload
    stats: Payload


class StructuredAiInput(BaseModel):
    headcount: Literal["50 人以内", "50 – 200 人", "200 – 500 人", "500 人以上"]
    venue: Literal["小型包间 / 会议室", "中型多功能厅", "大型宴会厅", "线上线下多会场"]
    vibe: Literal["轻松破冰", "热烈高燃", "端庄正式", "浪漫温馨"]
    plays: list[Literal["签到暖场", "实时弹幕", "滚动抽奖", "数字竞猜", "摇一摇竞技", "红包雨"]]
    extraNote: str = ""


class PlannedStage(BaseModel):
    order: str
    name: str
    play: str
    prize: str
    duration: str
    status: Literal["待开始", "进行中", "已完成"] = "待开始"


class GeneratedEventPlan(BaseModel):
    id: str
    title: str
    scaleLabel: str
    headcountText: str
    screenSpec: str
    vibeNote: str
    themeId: Literal["aurora", "sky", "orchid"]
    themeName: str
    danmakuStrategy: str
    stages: list[PlannedStage]
    fromAi: bool = True
