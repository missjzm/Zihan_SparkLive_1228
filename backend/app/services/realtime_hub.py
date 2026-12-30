from __future__ import annotations

import asyncio
import json
from typing import AsyncIterator, Optional

from ..schemas import Payload
from .workspace_service import now_ms


class RealtimeHub:
    """One event loop per server. A global subscriber receives all project events."""

    def __init__(self) -> None:
        self.listeners: dict[asyncio.Queue, tuple[Optional[str], str]] = {}
        self.frames: dict[str, Payload] = {}

    def subscribe(self, project_id: Optional[str] = None, channel: str = "all") -> asyncio.Queue:
        queue: asyncio.Queue = asyncio.Queue(maxsize=64)
        self.listeners[queue] = (project_id, channel)
        return queue

    def unsubscribe(self, queue: asyncio.Queue) -> None:
        self.listeners.pop(queue, None)

    def publish(self, message: Payload, project_id: Optional[str] = None) -> None:
        kind = message["type"]
        danmaku = kind.startswith("DANMAKU_")
        for queue, (scope, channel) in self.listeners.items():
            if channel == "workspace" and (danmaku or kind.startswith(("GUESS_", "RACE_"))):
                continue
            if channel == "moderator" and not danmaku:
                continue
            if channel == "public" and kind == "DANMAKU_PENDING":
                continue
            if project_id and scope and scope != project_id:
                continue
            if queue.full():
                # Let EventSource reconnect and refresh its own subscriptions.
                while not queue.empty():
                    queue.get_nowait()
                queue.put_nowait(None)
            queue.put_nowait(message)

    def updated(self, project_id: str, source: str, source_id: Optional[str] = None) -> None:
        self.publish({"type": "PROJECT_UPDATED", "projectId": project_id, "source": source,
                      "sourceId": source_id, "timestamp": now_ms()}, project_id)

    def rolling(self, frame: Payload) -> None:
        pid = frame["projectId"]
        previous = self.frames.get(pid)
        self.frames[pid] = frame
        # The draw transaction can already have stopped this round before the console ACK.
        if previous and not frame["isRolling"] and not previous["isRolling"]:
            keys = ("stageUid", "roundId", "intervalMs", "sourceId")
            if all(previous.get(key) == frame.get(key) for key in keys):
                return
        self.publish({"type": "ROLLING_FRAME", "payload": frame}, pid)

    async def stream(self, project_id: Optional[str], channel: str = "all") -> AsyncIterator[str]:
        queue = self.subscribe(project_id, channel)
        try:
            yield "retry: 2000\n\n"
            if channel != "moderator" and project_id in self.frames:
                frame = self.frames[project_id]
                yield encode({"type": "ROLLING_FRAME", "payload": frame})
            while True:
                try:
                    event = await asyncio.wait_for(queue.get(), timeout=15)
                    if event is None:
                        return
                    yield encode(event)
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            self.unsubscribe(queue)


def encode(event: Payload) -> str:
    return f"data: {json.dumps(event, ensure_ascii=False)}\n\n"
