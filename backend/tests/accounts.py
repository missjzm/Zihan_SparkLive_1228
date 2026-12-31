from __future__ import annotations

import os

from fastapi.testclient import TestClient


def login_admin(client: TestClient) -> None:
    password = os.getenv("SPARKLIVE_ADMIN_PASSWORD") or "SparkAdmin2027!"
    assert client.post("/api/auth/login", json={"username": "admin", "password": password}).is_success
