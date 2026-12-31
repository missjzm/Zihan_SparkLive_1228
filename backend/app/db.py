from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

SCHEMA = """
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS workspace_meta(key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users(
    id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','user')),
    active INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS user_sessions(
    token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_by_user ON user_sessions(user_id);
CREATE TABLE IF NOT EXISTS projects(
    id TEXT PRIMARY KEY, title TEXT NOT NULL, status TEXT NOT NULL,
    payload_json TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, updated_at INTEGER NOT NULL,
    owner_id TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS draw_audit_logs(
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL, stage_uid TEXT NOT NULL,
    round_id TEXT NOT NULL, pool_size INTEGER NOT NULL, winner_count INTEGER NOT NULL,
    winner_ids_json TEXT NOT NULL, algorithm TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS danmaku_mutes(
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    sender_id TEXT NOT NULL, PRIMARY KEY(project_id,sender_id)
);
CREATE TABLE IF NOT EXISTS danmaku_messages(
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    sender_id TEXT NOT NULL DEFAULT '',
    sender_name TEXT NOT NULL,
    avatar_text TEXT NOT NULL,
    avatar_color TEXT NOT NULL DEFAULT 'bg-violet-500',
    content TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT '#FFFFFF',
    role TEXT NOT NULL DEFAULT 'participant',
    status TEXT NOT NULL DEFAULT 'approved',
    pinned INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS danmaku_by_project ON danmaku_messages(project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS danmaku_by_status ON danmaku_messages(project_id, status, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS danmaku_pin ON danmaku_messages(project_id) WHERE pinned=1;
CREATE TRIGGER IF NOT EXISTS delete_project_danmaku AFTER DELETE ON projects
BEGIN
    DELETE FROM danmaku_messages WHERE project_id=OLD.id;
END;
CREATE TABLE IF NOT EXISTS guess_submissions(
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    stage_uid TEXT NOT NULL,
    sender_id TEXT NOT NULL DEFAULT '',
    sender_name TEXT NOT NULL,
    avatar_text TEXT NOT NULL,
    avatar_color TEXT NOT NULL DEFAULT 'bg-violet-500',
    value REAL NOT NULL,
    gap REAL NOT NULL,
    created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS guess_by_stage ON guess_submissions(project_id, stage_uid, created_at ASC);
CREATE INDEX IF NOT EXISTS guess_by_sender ON guess_submissions(project_id, stage_uid, sender_id);
CREATE TRIGGER IF NOT EXISTS delete_project_guess AFTER DELETE ON projects
BEGIN
    DELETE FROM guess_submissions WHERE project_id=OLD.id;
END;
CREATE TABLE IF NOT EXISTS red_packet_grabs(
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    stage_uid TEXT NOT NULL,
    round_id TEXT NOT NULL,
    sender_id TEXT NOT NULL,
    sender_name TEXT NOT NULL,
    avatar_text TEXT NOT NULL,
    avatar_color TEXT NOT NULL DEFAULT 'bg-rose-500',
    amount_cents INTEGER NOT NULL,
    prize_label TEXT NOT NULL DEFAULT '',
    is_lucky INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS red_packet_by_round
    ON red_packet_grabs(project_id, stage_uid, round_id, created_at DESC);
CREATE INDEX IF NOT EXISTS red_packet_by_sender
    ON red_packet_grabs(project_id, stage_uid, round_id, sender_id);
CREATE TRIGGER IF NOT EXISTS delete_project_red_packet AFTER DELETE ON projects
BEGIN
    DELETE FROM red_packet_grabs WHERE project_id=OLD.id;
END;
CREATE TABLE IF NOT EXISTS race_entries(
    project_id TEXT NOT NULL,
    stage_uid TEXT NOT NULL,
    sender_id TEXT NOT NULL,
    sender_name TEXT NOT NULL,
    avatar_text TEXT NOT NULL,
    avatar_color TEXT NOT NULL DEFAULT 'bg-amber-500',
    horse_idx INTEGER NOT NULL DEFAULT 0,
    score INTEGER NOT NULL DEFAULT 0,
    peak_cps REAL NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (project_id, stage_uid, sender_id)
);
CREATE INDEX IF NOT EXISTS race_leaderboard ON race_entries(project_id, stage_uid, score DESC, updated_at ASC);
CREATE TRIGGER IF NOT EXISTS delete_project_race AFTER DELETE ON projects
BEGIN
    DELETE FROM race_entries WHERE project_id=OLD.id;
END;
CREATE INDEX IF NOT EXISTS draw_history ON draw_audit_logs(project_id, created_at DESC);
"""


@contextmanager
def transaction(path: Path, *, write: bool = False) -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(path, timeout=10)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA foreign_keys=ON")
        with conn:
            conn.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield conn
    finally:
        conn.close()


def initialize(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with transaction(path) as conn:
        conn.executescript(SCHEMA)
        conn.execute("BEGIN IMMEDIATE")
        columns = {row["name"] for row in conn.execute("PRAGMA table_info(projects)")}
        if "owner_id" not in columns:
            conn.execute("ALTER TABLE projects ADD COLUMN owner_id TEXT NOT NULL DEFAULT ''")
        conn.execute("CREATE INDEX IF NOT EXISTS projects_by_owner ON projects(owner_id)")
