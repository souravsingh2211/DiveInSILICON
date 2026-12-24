"""Small in-memory limiter for failed or repeated attempts (login, password change, signup).

It counts events per key in a sliding window. Counts live in this process only, so they reset on
restart and are not shared between several server processes; that is enough to stop simple
password guessing on a single-server deployment.
"""
import math
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request


class AttemptLimiter:
    def __init__(self, limit: int, window_seconds: int):
        self.limit = limit
        self.window = window_seconds
        self._events = defaultdict(deque)
        self._lock = threading.Lock()

    def _trim(self, q: deque, now: float):
        while q and now - q[0] > self.window:
            q.popleft()

    def check(self, key: str):
        """Raise 429 if this key has used up its attempts in the current window."""
        now = time.monotonic()
        with self._lock:
            q = self._events.get(key)
            if not q:
                return
            self._trim(q, now)
            if len(q) >= self.limit:
                wait = max(1, math.ceil(self.window - (now - q[0])))
                minutes = math.ceil(wait / 60)
                raise HTTPException(
                    status_code=429,
                    detail=f"Too many attempts. Please try again in {minutes} minute{'s' if minutes != 1 else ''}.",
                    headers={"Retry-After": str(wait)},
                )
            if not q:
                del self._events[key]

    def hit(self, key: str):
        now = time.monotonic()
        with self._lock:
            q = self._events[key]
            self._trim(q, now)
            q.append(now)

    def reset(self, key: str):
        with self._lock:
            self._events.pop(key, None)


def client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


# Failed logins: per email (stops guessing one account) and per IP (stops spraying many accounts).
login_by_email = AttemptLimiter(limit=8, window_seconds=15 * 60)
login_by_ip = AttemptLimiter(limit=30, window_seconds=15 * 60)
# Wrong current password on the change-password form, per user.
password_by_user = AttemptLimiter(limit=8, window_seconds=15 * 60)
# New accounts per IP.
signup_by_ip = AttemptLimiter(limit=10, window_seconds=60 * 60)
# Payment orders started per user.
order_by_user = AttemptLimiter(limit=10, window_seconds=60 * 60)
# Contact form messages per IP.
contact_by_ip = AttemptLimiter(limit=5, window_seconds=60 * 60)
