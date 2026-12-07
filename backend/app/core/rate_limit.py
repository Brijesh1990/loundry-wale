"""Thread-safe, bounded-memory sliding-window in-process rate limiter dependency."""

from __future__ import annotations

import math
import re
import threading
import time
from collections import defaultdict, deque
from collections.abc import Callable

from fastapi import Request

from app.core.exceptions import RateLimitError

_MAX_BUCKETS = 10_000
_SAFE_IP_RE = re.compile(r"[^0-9A-Fa-f:.]")


class SlidingWindowRateLimiter:
    """Tracks request timestamps per (scope, client_ip) key with bounded memory."""

    def __init__(self, *, max_buckets: int = _MAX_BUCKETS) -> None:
        self._lock = threading.Lock()
        self._max_buckets = max_buckets
        self._buckets: dict[str, deque[float]] = defaultdict(deque)
        self._last_seen: dict[str, float] = {}
        self._ops = 0

    def _prune_stale_locked(self, now: float, *, max_idle_seconds: float = 3600.0) -> None:
        stale = [k for k, ts in self._last_seen.items() if now - ts > max_idle_seconds]
        for k in stale:
            self._buckets.pop(k, None)
            self._last_seen.pop(k, None)

        # Hard cap protection against spoofed X-Forwarded-For memory exhaustion.
        if len(self._buckets) > self._max_buckets:
            overflow = len(self._buckets) - self._max_buckets
            oldest = sorted(self._last_seen.items(), key=lambda kv: kv[1])[:overflow]
            for k, _ in oldest:
                self._buckets.pop(k, None)
                self._last_seen.pop(k, None)

    def check(self, key: str, *, max_requests: int, window_seconds: int) -> None:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            self._ops += 1
            if self._ops % 256 == 0 or len(self._buckets) > self._max_buckets:
                self._prune_stale_locked(now)

            bucket = self._buckets[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= max_requests:
                self._last_seen[key] = now
                retry_after = max(1, math.ceil(window_seconds - (now - bucket[0])))
                raise RateLimitError(retry_after=retry_after)
            bucket.append(now)
            self._last_seen[key] = now

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()
            self._last_seen.clear()
            self._ops = 0


_limiter = SlidingWindowRateLimiter()


def reset_rate_limiter() -> None:
    """Clear all buckets (useful between automated tests)."""
    _limiter.reset()


def client_ip(request: Request) -> str:
    """Extract sanitized client IP (<=45 chars) respecting X-Forwarded-For behind proxies."""
    xff = request.headers.get("X-Forwarded-For")
    raw = xff.split(",")[0].strip() if xff else (request.client.host if request.client else "")
    cleaned = _SAFE_IP_RE.sub("", raw)[:45]
    return cleaned or "unknown"


def rate_limit(max_requests: int, window_seconds: int, *, scope: str) -> Callable[[Request], None]:
    """FastAPI dependency enforcing ``max_requests`` per ``window_seconds`` per client IP."""

    def _dependency(request: Request) -> None:
        key = f"{scope}:{client_ip(request)}"
        _limiter.check(key, max_requests=max_requests, window_seconds=window_seconds)

    return _dependency
