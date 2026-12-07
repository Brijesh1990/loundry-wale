"""Phase 14 Render deployment readiness tests: MySQL TLS, URL normalization, Blueprint & smoke verifier."""

from __future__ import annotations

import ssl
from pathlib import Path

from app.core import config, database
from app.models.enums import RoleCode
from app.scripts.verify_deployment import run_smoke_checks


def test_normalize_database_url_converts_plain_mysql_scheme():
    assert (
        database.normalize_database_url("mysql://u:p@db.example:3306/lw")
        == "mysql+pymysql://u:p@db.example:3306/lw"
    )
    assert (
        database.normalize_database_url("mysql+pymysql://u:p@db.example:3306/lw")
        == "mysql+pymysql://u:p@db.example:3306/lw"
    )
    assert database.normalize_database_url("sqlite:///:memory:") == "sqlite:///:memory:"


def test_mysql_ssl_context_enforces_tls_verification(monkeypatch):
    monkeypatch.setenv("DB_SSL_REQUIRED", "true")
    monkeypatch.setenv("DB_SSL_CA", "")
    config.get_settings.cache_clear()
    try:
        args = database._connect_args("mysql://u:p@cloud.example:3306/lw")
        assert args["charset"] == "utf8mb4"
        ctx = args["ssl"]
        assert isinstance(ctx, ssl.SSLContext)
        assert ctx.verify_mode == ssl.CERT_REQUIRED
        assert ctx.check_hostname is True
        assert ctx.minimum_version >= ssl.TLSVersion.TLSv1_2
    finally:
        config.get_settings.cache_clear()


def test_render_blueprint_configuration_and_zero_secrets():
    repo_root = Path(__file__).resolve().parents[2]
    render_yaml = (repo_root / "render.yaml").read_text(encoding="utf-8")

    assert "rootDir: backend" in render_yaml
    assert "healthCheckPath: /health" in render_yaml
    assert "APP_ENV" in render_yaml and '"production"' in render_yaml
    assert "DB_SSL_REQUIRED" in render_yaml and '"true"' in render_yaml
    assert "REFRESH_COOKIE_SECURE" in render_yaml and '"true"' in render_yaml
    assert "generateValue: true" in render_yaml
    assert "python -m app.scripts.render_start" in render_yaml

    # Must never contain real credentials or live gateway keys.
    for forbidden in ("rzp_live_", "rzp_test_", "mysql+pymysql://"):
        assert forbidden not in render_yaml


def test_verify_deployment_smoke_runner_against_app(client, create_user_with_role, monkeypatch):
    monkeypatch.setattr(database, "check_database", lambda: "up")
    admin = create_user_with_role(
        role_code=RoleCode.SUPER_ADMIN,
        email="deploy.admin@example.com",
        phone="9845099888",
    )

    results = run_smoke_checks(
        client,
        frontend_origin="http://localhost:5173",
        email=admin.email,
        password="StrongPass@123",
    )
    assert results
    failed = [(name, detail) for name, ok, detail in results if not ok]
    assert not failed, f"Smoke checks failed: {failed}"
