"""Application configuration loaded from environment variables via Pydantic Settings.

All secrets are read from the environment (or a git-ignored ``.env`` file) and are
never hard-coded. In production the settings are validated strictly at startup so
the service refuses to boot with missing or insecure configuration.
"""

from __future__ import annotations

from functools import lru_cache
from typing import Literal

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_INSECURE_PLACEHOLDERS = {
    "",
    "changeme",
    "change_me",
    "secret",
    "replace_with_secure_random_secret",
    "replace_with_separate_secure_secret",
    "dev-secret-key-change-me",
    "dev-jwt-secret-change-me",
}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # --- Application -------------------------------------------------------
    APP_NAME: str = "Loundry Wale"
    APP_ENV: Literal["development", "test", "production"] = "development"
    APP_VERSION: str = "0.1.0"
    API_V1_PREFIX: str = "/api/v1"
    LOG_LEVEL: str = "INFO"

    # --- Secrets -----------------------------------------------------------
    # Development defaults are intentionally obvious and rejected in production.
    SECRET_KEY: str = "dev-secret-key-change-me"
    JWT_SECRET_KEY: str = "dev-jwt-secret-change-me"
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=15, ge=1, le=120)
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = Field(default=7, ge=1, le=60)

    # --- Database ----------------------------------------------------------
    DATABASE_URL: str = ""
    TEST_DATABASE_URL: str = ""
    DB_POOL_SIZE: int = 5
    DB_MAX_OVERFLOW: int = 10
    DB_POOL_RECYCLE_SECONDS: int = 280
    DB_ECHO: bool = False
    DB_SSL_REQUIRED: bool = False
    DB_SSL_CA: str = ""  # path to CA bundle for managed MySQL (optional)

    # --- Web / CORS / cookies ----------------------------------------------
    FRONTEND_URL: str = "http://localhost:5173"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    REFRESH_COOKIE_NAME: str = "lw_refresh"
    REFRESH_COOKIE_SECURE: bool = False
    REFRESH_COOKIE_SAMESITE: Literal["lax", "strict", "none"] = "lax"

    # --- Payments (Razorpay) -----------------------------------------------
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    RAZORPAY_WEBHOOK_SECRET: str = ""
    PAYMENT_TEST_SIMULATOR_ENABLED: bool = False

    # --- Email (SMTP) -------------------------------------------------------
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""
    SMTP_USE_TLS: bool = True

    # --- Seeding & Startup -------------------------------------------------
    RUN_MIGRATIONS_ON_STARTUP: bool = False
    RUN_SEED_ON_STARTUP: bool = False
    SEED_SUPER_ADMIN_EMAIL: str = ""
    SEED_SUPER_ADMIN_PASSWORD: str = ""
    SEED_SUPER_ADMIN_PHONE: str = ""

    # ----------------------------------------------------------------------
    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def is_production(self) -> bool:
        return self.APP_ENV == "production"

    @property
    def database_configured(self) -> bool:
        return bool(self.DATABASE_URL.strip())

    @property
    def smtp_configured(self) -> bool:
        return bool(self.SMTP_HOST and self.SMTP_FROM_EMAIL)

    @property
    def razorpay_configured(self) -> bool:
        return bool(self.RAZORPAY_KEY_ID and self.RAZORPAY_KEY_SECRET)

    @model_validator(mode="after")
    def _validate_production(self) -> "Settings":
        """Fail fast when configuration is insecure or production env vars are missing."""
        if self.JWT_ALGORITHM not in {"HS256", "HS384", "HS512"}:
            raise ValueError("JWT_ALGORITHM must be one of HS256, HS384, HS512")

        if self.REFRESH_COOKIE_SAMESITE == "none" and not self.REFRESH_COOKIE_SECURE:
            raise ValueError("REFRESH_COOKIE_SECURE must be true when REFRESH_COOKIE_SAMESITE=none")

        if not self.is_production:
            return self

        problems: list[str] = []
        for name in ("SECRET_KEY", "JWT_SECRET_KEY"):
            value = getattr(self, name)
            if value.strip().lower() in _INSECURE_PLACEHOLDERS or len(value) < 32:
                problems.append(f"{name} must be a random secret of at least 32 characters")
        if self.SECRET_KEY == self.JWT_SECRET_KEY:
            problems.append("SECRET_KEY and JWT_SECRET_KEY must differ")
        if not self.database_configured or "USER:PASSWORD@HOST" in self.DATABASE_URL:
            problems.append("DATABASE_URL must be configured with a real database connection string")
        if not self.cors_origins_list or "*" in self.cors_origins_list:
            problems.append("CORS_ORIGINS must list explicit origins (no '*')")
        elif any(not origin.startswith("https://") for origin in self.cors_origins_list):
            problems.append("CORS_ORIGINS must use https:// origins in production")
        if not self.FRONTEND_URL.strip().startswith("https://"):
            problems.append("FRONTEND_URL must use https:// in production")
        if not self.REFRESH_COOKIE_SECURE:
            problems.append("REFRESH_COOKIE_SECURE must be true in production")
        if self.RAZORPAY_KEY_ID and (
            not self.RAZORPAY_KEY_SECRET or self.RAZORPAY_KEY_SECRET.strip() == "your_key_secret"
        ):
            problems.append("RAZORPAY_KEY_SECRET must be set when RAZORPAY_KEY_ID is configured")
        if self.RAZORPAY_KEY_ID.strip().startswith("rzp_live_") and self.PAYMENT_TEST_SIMULATOR_ENABLED:
            problems.append("PAYMENT_TEST_SIMULATOR_ENABLED must be false when live Razorpay keys (rzp_live_*) are configured")
        if self.SMTP_HOST and self.SMTP_HOST.strip() != "your_smtp_host" and not self.SMTP_FROM_EMAIL:
            problems.append("SMTP_FROM_EMAIL must be set when SMTP_HOST is configured")
        if problems:
            raise ValueError("Invalid production configuration: " + "; ".join(problems))
        return self


@lru_cache
def get_settings() -> Settings:
    """Return the cached settings instance."""
    return Settings()
