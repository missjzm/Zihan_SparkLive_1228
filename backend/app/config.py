from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def origins() -> list[str]:
    default = "http://localhost:5173,http://127.0.0.1:5173"
    return [s.strip() for s in os.getenv("CORS_ORIGINS", default).split(",") if s.strip()]


@dataclass(frozen=True)
class Settings:
    db_path: Path = field(default_factory=lambda: Path(os.getenv("DB_PATH", ROOT / "sparklive.db")))
    host: str = field(default_factory=lambda: os.getenv("HOST", "127.0.0.1"))
    port: int = field(default_factory=lambda: int(os.getenv("PORT", "8000")))
    cors_origins: list[str] = field(default_factory=origins)
    static_dir: Path = field(default_factory=lambda: Path(
        os.getenv("STATIC_DIR", ROOT.parent / "frontend" / "dist")
    ))
    planner_engine: str = field(default_factory=lambda: os.getenv("PLANNER_ENGINE", "structured"))
