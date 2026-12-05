"""Domain HTTP exceptions mapped to uniform JSON error responses."""

from __future__ import annotations

from fastapi import status


class AppError(Exception):
    """Base application error carrying HTTP status, message, and machine code."""

    def __init__(
        self,
        detail: str,
        *,
        status_code: int = status.HTTP_400_BAD_REQUEST,
        code: str = "BAD_REQUEST",
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(detail)
        self.detail = detail
        self.status_code = status_code
        self.code = code
        self.headers = headers or {}


class BadRequestError(AppError):
    def __init__(self, detail: str, code: str = "BAD_REQUEST") -> None:
        super().__init__(detail, status_code=status.HTTP_400_BAD_REQUEST, code=code)


class UnauthorizedError(AppError):
    def __init__(self, detail: str = "Authentication required", code: str = "UNAUTHORIZED") -> None:
        super().__init__(
            detail,
            status_code=status.HTTP_401_UNAUTHORIZED,
            code=code,
            headers={"WWW-Authenticate": "Bearer"},
        )


class ForbiddenError(AppError):
    def __init__(self, detail: str = "Insufficient permissions", code: str = "FORBIDDEN") -> None:
        super().__init__(detail, status_code=status.HTTP_403_FORBIDDEN, code=code)


class NotFoundError(AppError):
    def __init__(self, detail: str = "Resource not found", code: str = "NOT_FOUND") -> None:
        super().__init__(detail, status_code=status.HTTP_404_NOT_FOUND, code=code)


class ConflictError(AppError):
    def __init__(self, detail: str, code: str = "CONFLICT") -> None:
        super().__init__(detail, status_code=status.HTTP_409_CONFLICT, code=code)


class RateLimitError(AppError):
    def __init__(self, retry_after: int) -> None:
        super().__init__(
            "Too many requests. Please try again shortly.",
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            code="RATE_LIMITED",
            headers={"Retry-After": str(max(1, retry_after))},
        )
