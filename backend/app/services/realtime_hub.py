from __future__ import annotations

import asyncio
import json
from typing import AsyncIterator, Optional

from ..schemas import Payload
from .workspace_service import now_ms


class RealtimeHub:
    """One event loop per server. A global subscriber receives all project events."""

    def __init__(self) -> None:
        self.listeners: dict[asyncio.Queue, Optional[str]] = {}
        self.frames: dict[str, Payload] = {}

    def subscribe(self, project_id: Optional[str] = None) -> asyncio.Queue:
        queue: asyncio.Queue = asyncio.Queue(maxsize=64)
        self.listeners[queue] = project_id
        return queue

    def unsubscribe(self, queue: asyncio.Queue) -> None:
        self.listeners.pop(queue, None)

    def publish(self, message: Payload, project_id: Optional[str] = None) -> None:
        for queue, scope in self.listeners.items():
            if project_id and scope and scope != project_id:
                continue
            if queue.full():
                # Invalidate stale state instead of losing a project update behind scroll ticks.
                while not queue.empty():
                    queue.get_nowait()
                queue.put_nowait({"type": "PROJECT_UPDATED", "source": "resync"})
            queue.put_nowait(message)

    def updated(self, project_id: str, source: str, source_id: Optional[str] = None) -> None:
        self.publish({"type": "PROJECT_UPDATED", "projectId": project_id, "source": source,
                      "sourceId": source_id, "timestamp": now_ms()}, project_id)

    def rolling(self, frame: Payload) -> None:
        pid = frame["projectId"]
        self.frames[pid] = frame
        self.publish({"type": "ROLLING_FRAME", "payload": frame}, pid)

    async def stream(self, project_id: Optional[str]) -> AsyncIterator[str]:
        queue = self.subscribe(project_id)
        try:
            yield "retry: 2000\n\n"
            if project_id in self.frames:
                frame = self.frames[project_id]
                yield encode({"type": "ROLLING_FRAME", "payload": frame})
            while True:
                try:
                    yield encode(await asyncio.wait_for(queue.get(), timeout=15))
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            self.unsubscribe(queue)


def encode(event: Payload) -> str:
    return f"data: {json.dumps(event, ensure_ascii=False)}\n\n"
