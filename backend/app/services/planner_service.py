from __future__ import annotations

import re
from uuid import uuid4

from ..schemas import GeneratedEventPlan, PlannedStage, StructuredAiInput
from .workspace_service import ServiceError

COUNTS = {"50 人以内": 35, "50 – 200 人": 150, "200 – 500 人": 350, "500 人以上": 600}
SCREENS = {
    "大型宴会厅": "32:9 超宽 LED 主屏", "线上线下多会场": "16:9 主屏 + 云端同步",
    "小型包间 / 会议室": "16:9 投影 / 电视屏", "中型多功能厅": "16:9 标准 LED 主屏",
}
THEMES = {
    "轻松破冰": ("aurora", "星燃暮紫"), "热烈高燃": ("sky", "炽焰鎏金"),
    "端庄正式": ("orchid", "暮霞紫韵"), "浪漫温馨": ("orchid", "暮霞紫韵"),
}


def title(body: StructuredAiInput) -> str:
    note = body.extraNote.strip()
    if note and len(note.encode("utf-16-le")) <= 32:
        return note
    if re.search("团建|聚餐|小酌", note) or body.headcount == "50 人以内":
        return "星光私享聚会" if body.vibe == "浪漫温馨" else "团队专属互动专场"
    if "婚礼" in note or body.vibe == "浪漫温馨":
        return "星梦之夜 · 浪漫晚宴盛典"
    if re.search("发布|峰会|答谢|客户", note) or body.vibe == "端庄正式":
        return "2027 品牌盛会暨贵宾答谢夜"
    return "2027 年度星燃盛典"


def strategy(body: StructuredAiInput, count: int) -> str:
    if "实时弹幕" not in body.plays:
        return "仅开奖公示高亮播报"
    if body.vibe == "端庄正式":
        return "底部条带 + 敏感词严格审核"
    if count >= 500:
        return "500+ 并发削峰 · 暖场全屏 / 开奖底部"
    return "全屏暖场弹幕 · 支持预设色"


def stages(body: StructuredAiInput, count: int) -> list[PlannedStage]:
    plays = body.plays or ["签到暖场", "滚动抽奖"]
    result: list[PlannedStage] = []

    def append(name: str, play: str, prize: str, minutes: int) -> None:
        result.append(PlannedStage(order=f"环节 0{len(result) + 1}", name=name, play=play,
                                   prize=prize, duration=f"{minutes} 分钟"))

    if "签到暖场" in plays or "实时弹幕" in plays:
        append("扫码签到与弹幕暖场" if "实时弹幕" in plays else "扫码签到与头像墙汇聚",
               "3D 签到抽奖", f"入场礼遇 · {max(3, int(count * 0.06 + 0.5))} 份", 15 if count >= 200 else 10)
    if "摇一摇竞技" in plays:
        append("全场团队竞速赛" if body.vibe == "端庄正式" else "全场摇一摇赛马竞速",
               "摇一摇竞技", f"竞速优胜奖 · {10 if count >= 200 else 5} 份", 8)
    if "数字竞猜" in plays:
        append("多会场同步数字竞猜" if body.venue == "线上线下多会场" else "全员数字竞猜与热力揭晓",
               "数字竞猜", f"二等奖 · {8 if count >= 200 else 3} 份", 10)
    if "红包雨" in plays:
        append("限时全屏红包雨", "全屏红包雨", f"现金 / 礼券池 · {max(15, int(count * 0.25 + 0.5))} 份", 5)
    if "滚动抽奖" in plays or len(result) < 2:
        quota = 5 if count >= 500 else 3 if count >= 150 else 1
        append("压轴特等奖分批抽取" if count >= 200 else "压轴幸运大奖抽取",
               "滚动暂停抽奖", f"特等奖 · {quota} 份", 10)
    return result


def generate(body: StructuredAiInput, engine: str) -> GeneratedEventPlan:
    if engine != "structured":
        raise ServiceError("当前编排引擎尚未接入", 503)
    count = COUNTS[body.headcount]
    screen = SCREENS[body.venue]
    theme, name = THEMES[body.vibe]
    return GeneratedEventPlan(
        id=f"ai-{uuid4().hex}", title=title(body), scaleLabel=f"{body.headcount} · {body.venue}",
        headcountText=body.headcount, screenSpec=screen, vibeNote=f"{body.vibe}基调 · {screen}",
        themeId=theme, themeName=name, danmakuStrategy=strategy(body, count), stages=stages(body, count),
    )
