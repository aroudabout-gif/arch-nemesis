"""Settings read from environment variables. Nothing secret is ever written to disk or logged."""

from __future__ import annotations

import os
import socket
import tempfile
from dataclasses import dataclass


class ConfigError(RuntimeError):
    pass


@dataclass(frozen=True)
class Settings:
    token: str
    secret: str
    backend_url: str
    poll_interval: float
    heartbeat_interval: float
    claim_limit: int
    lease_seconds: int
    state_dir: str
    worker: str
    log_level: str


def _number(name: str, default: float, low: float, high: float) -> float:
    raw = os.environ.get(name, "").strip()
    if raw == "":
        return default
    try:
        value = float(raw)
    except ValueError as exc:
        raise ConfigError(f"{name} must be a number") from exc
    if not low <= value <= high:
        raise ConfigError(f"{name} must be between {low:g} and {high:g}")
    return value


def load() -> Settings:
    token = os.environ.get("DISCORD_BOT_TOKEN", "").strip()
    secret = os.environ.get("BOT_SHARED_SECRET", "").strip()
    backend_url = os.environ.get("BACKEND_URL", "").strip().rstrip("/")

    missing = [n for n, v in (("DISCORD_BOT_TOKEN", token), ("BOT_SHARED_SECRET", secret), ("BACKEND_URL", backend_url)) if not v]
    if missing:
        raise ConfigError("Missing environment variables: " + ", ".join(missing))
    if len(secret) < 32:
        raise ConfigError("BOT_SHARED_SECRET must be at least 32 characters, the same value saved on the website")
    local = backend_url.startswith(("http://localhost", "http://127.0.0.1"))
    if not backend_url.startswith("https://") and not local:
        raise ConfigError("BACKEND_URL must start with https://")

    return Settings(
        token=token,
        secret=secret,
        backend_url=backend_url,
        poll_interval=_number("POLL_INTERVAL_SECONDS", 5, 2, 300),
        # The website shows the bot as offline after 90 seconds without a heartbeat.
        heartbeat_interval=_number("HEARTBEAT_INTERVAL_SECONDS", 30, 10, 60),
        claim_limit=int(_number("CLAIM_LIMIT", 10, 1, 25)),
        lease_seconds=int(_number("LEASE_SECONDS", 120, 30, 600)),
        state_dir=os.environ.get("STATE_DIR", "").strip() or os.path.join(tempfile.gettempdir(), "arch-nemesis-bot"),
        worker=(os.environ.get("RAILWAY_REPLICA_ID") or socket.gethostname() or "bot")[:80],
        log_level=os.environ.get("LOG_LEVEL", "INFO").upper(),
    )
