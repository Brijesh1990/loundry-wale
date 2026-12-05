"""Thread-safe sliding-window in-process rate limiter dependency."""

from __future__ import annotations

import math
import threading
import time
from collections import defaultdict, deque
from collections.abc import Callable

from fastapi import Request

from app.core.exceptions import RateLimitError


class SlidingWindowRateLimiter:
    """Tracks request timestamps per (scope, client_ip) key."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._buckets: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str, *, max_requests: int, window_seconds: int) -> None:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            bucket = self._buckets[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= max_requests:
                retry_after = math.ceil(window_seconds - (now - bucket[0]))
                raise RateLimitError(retry_after=retry_after)
            bucket.append(now)

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()


_limiter = SlidingWindowRateLimiter()


def reset_rate_limiter() -> None:
    """Clear all buckets (useful between automated tests)."""
    _limiter.reset()


def client_ip(request: Request) -> str:
    """Extract client IP respecting X-Forwarded-For behind Render/Vercel proxies."""
    xff = request.headers.get("X-Forwarded-For")
    if xff:
        return xff.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def rate_limit(max_requests: int, window_seconds: int, *, scope: str) -> Callable[[Request], None]:
    """FastAPI dependency enforcing ``max_requests`` per ``window_seconds`` per client IP."""

    def _dependency(request: Request) -> None:
        key = f"{scope}:{client_ip(request)}"
        _limiter.check(key, max_requests=max_requests, window_seconds=window_seconds)

    return _dependency
