"""Post-deployment smoke verifier for a live Render backend (Phase 14 Tasks 12–16).

Usage:
    python -m app.scripts.verify_deployment --base-url https://loundry-wale-api.onrender.com
    python -m app.scripts.verify_deployment \
        --base-url https://loundry-wale-api.onrender.com \
        --frontend-origin https://loundry-wale.vercel.app

Optional authenticated CRUD verification (credentials read from env, never printed):
    VERIFY_EMAIL=owner@example.com VERIFY_PASSWORD=... \
        python -m app.scripts.verify_deployment --base-url https://loundry-wale-api.onrender.com
"""

from __future__ import annotations

import argparse
import os
import sys
from typing import Any

import httpx


def run_smoke_checks(
    client: httpx.Client,
    *,
    frontend_origin: str | None = None,
    email: str | None = None,
    password: str | None = None,
) -> list[tuple[str, bool, str]]:
    results: list[tuple[str, bool, str]] = []

    def record(name: str, ok: bool, detail: str) -> None:
        results.append((name, ok, detail))

    # 1. GET /health (application + MySQL DB status, zero credential leakage)
    res = client.get("/health")
    body: dict[str, Any] = res.json() if res.headers.get("content-type", "").startswith("application/json") else {}
    leaked = any(tok in res.text.lower() for tok in ("mysql", "pymysql", "password", "secret"))
    health_ok = (
        res.status_code == 200
        and body.get("status") == "ok"
        and body.get("database") == "up"
        and not leaked
    )
    record("GET /health", health_ok, f"HTTP {res.status_code}, db={body.get('database')}, leaked={leaked}")

    # 2. Security headers
    sec_ok = (
        res.headers.get("x-content-type-options") == "nosniff"
        and res.headers.get("x-frame-options") == "DENY"
        and "x-request-id" in res.headers
    )
    record("Security headers", sec_ok, f"X-Frame-Options={res.headers.get('x-frame-options')}")

    # 3. API Documentation (/docs & /openapi.json)
    docs_res = client.get("/docs")
    spec_res = client.get("/openapi.json")
    record(
        "Swagger / OpenAPI",
        docs_res.status_code == 200 and spec_res.status_code == 200,
        f"/docs={docs_res.status_code}, /openapi.json={spec_res.status_code}",
    )

    # 4. CORS origin check (if provided)
    if frontend_origin:
        cors_res = client.get("/health", headers={"Origin": frontend_origin})
        allowed = cors_res.headers.get("access-control-allow-origin")
        record("CORS allowlist", allowed == frontend_origin, f"ACAO={allowed!r}")

    # 5. Public catalog & CMS read APIs (verifies live MySQL queries)
    for path in ("/api/v1/categories", "/api/v1/services", "/api/v1/public/offers", "/api/v1/public/faqs"):
        r = client.get(path)
        count = len(r.json()) if r.status_code == 200 and isinstance(r.json(), list) else -1
        record(f"GET {path}", r.status_code == 200, f"HTTP {r.status_code}, count={count}")

    # 6. Optional authentication & protected CRUD verification
    if email and password:
        login_res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
        login_ok = login_res.status_code == 200 and bool(login_res.json().get("access_token"))
        record("POST /api/v1/auth/login", login_ok, f"HTTP {login_res.status_code}")
        if login_ok:
            token = login_res.json()["access_token"]
            headers = {"Authorization": f"Bearer {token}"}
            me_res = client.get("/api/v1/auth/me", headers=headers)
            role = me_res.json().get("role") if me_res.status_code == 200 else None
            record("GET /api/v1/auth/me", me_res.status_code == 200, f"HTTP {me_res.status_code}, role={role}")
            if role in ("admin", "super_admin"):
                dash_res = client.get("/api/v1/admin/dashboard/summary", headers=headers)
                record(
                    "GET /api/v1/admin/dashboard/summary",
                    dash_res.status_code == 200,
                    f"HTTP {dash_res.status_code}",
                )

    return results


def main() -> None:
    parser = argparse.ArgumentParser(description="Verify a deployed Loundry Wale FastAPI backend")
    parser.add_argument("--base-url", required=True, help="Deployed backend URL (e.g. https://loundry-wale-api.onrender.com)")
    parser.add_argument("--frontend-origin", default=None, help="Allowed CORS frontend origin (e.g. https://loundry-wale.vercel.app)")
    parser.add_argument("--timeout", type=float, default=20.0, help="HTTP timeout in seconds")
    args = parser.parse_args()

    email = os.getenv("VERIFY_EMAIL")
    password = os.getenv("VERIFY_PASSWORD")

    with httpx.Client(base_url=args.base_url.rstrip("/"), timeout=args.timeout, follow_redirects=True) as client:
        results = run_smoke_checks(
            client,
            frontend_origin=args.frontend_origin,
            email=email,
            password=password,
        )

    failures = 0
    for name, ok, detail in results:
        icon = "PASS" if ok else "FAIL"
        print(f"[{icon}] {name}: {detail}")
        if not ok:
            failures += 1

    if failures:
        print(f"\nDeployment verification failed ({failures} check(s) failed).")
        sys.exit(1)
    print(f"\nAll {len(results)} deployment verification checks passed.")


if __name__ == "__main__":
    main()
