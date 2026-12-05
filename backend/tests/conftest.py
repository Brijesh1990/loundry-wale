"""Shared pytest fixtures."""

from __future__ import annotations

import os

# Force a predictable, isolated configuration for tests before the app is imported.
os.environ.setdefault("APP_ENV", "test")

import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import create_app


@pytest.fixture()
def client() -> TestClient:
    get_settings.cache_clear()
    with TestClient(create_app()) as test_client:
        yield test_client
