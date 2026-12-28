from __future__ import annotations

import json
import time
from datetime import date, timedelta
from pathlib import Path

from ..schemas import Payload


def sample_projects() -> list[Payload]:
    """Snapshots of the Studio sample factories with dates relative to first launch."""
    samples = json.loads(Path(__file__).with_name("samples.json").read_text(encoding="utf-8"))
    now = time.time_ns() // 1_000_000
    for project, offset, age in zip(samples, (0, 14, -12), (2, 1, 14)):
        project.update(
            meetingDate=(date.today() + timedelta(days=offset)).isoformat(),
            createdAt=now - age * 86_400_000,
            globalScreen=project["screens"][0]["config"],
        )
    return samples
