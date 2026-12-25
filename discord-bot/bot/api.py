"""Signed HTTP client for the ARCH NEMESIS website."""

from __future__ import annotations

import asyncio
import json
import logging
import random
from typing import Any

import aiohttp

from . import VERSION
from .signing import signed_headers

log = logging.getLogger("an.api")

HEARTBEAT = "/api/public/bot/heartbeat"
CLAIM = "/api/public/bot/events/claim"
ACK = "/api/public/bot/events/ack"
COMMANDS = "/api/public/bot/commands"


class BackendError(Exception):
    def __init__(self, status: int, code: str):
        super().__init__(f"website answered {status}: {code}")
        self.status = status
        self.code = code


class BackendClient:
    def __init__(self, base_url: str, secret: str, max_attempts: int = 4):
        self._base = base_url
        self._secret = secret
        self._max_attempts = max_attempts
        self._session: aiohttp.ClientSession | None = None

    async def start(self) -> None:
        if self._session is None:
            self._session = aiohttp.ClientSession(
                timeout=aiohttp.ClientTimeout(total=30),
                headers={"User-Agent": f"arch-nemesis-bot/{VERSION}"},
            )

    async def close(self) -> None:
        if self._session is not None:
            await self._session.close()
            self._session = None

    async def _post(self, path: str, payload: dict[str, Any], retry: bool = True) -> dict[str, Any]:
        if self._session is None:
            raise RuntimeError("BackendClient.start() was not called")
        body = json.dumps(payload, separators=(",", ":")).encode()
        attempts = self._max_attempts if retry else 1
        last: Exception | None = None
        for attempt in range(1, attempts + 1):
            # Signed again on every try: a timestamp and nonce are only good once.
            headers = signed_headers(self._secret, "POST", path, body)
            try:
                async with self._session.post(self._base + path, data=body, headers=headers) as response:
                    text = await response.text()
                    try:
                        data = json.loads(text)
                    except ValueError:
                        data = {}
                    if not isinstance(data, dict):
                        data = {}
                    if response.status < 400 and data.get("ok") is True:
                        return data
                    code = str(data.get("error") or f"http_{response.status}")
                    error = BackendError(response.status, code)
                    # Only server-side trouble is worth another try; a refused request stays refused.
                    if response.status < 500 or code == "bot_secret_not_configured":
                        raise error
                    last = error
            except (aiohttp.ClientError, asyncio.TimeoutError) as exc:
                last = exc
            if attempt < attempts:
                delay = min(2 ** (attempt - 1), 15) + random.random()
                log.warning("%s failed (%s), try %d of %d, again in %.1fs", path, last, attempt, attempts, delay)
                await asyncio.sleep(delay)
        if isinstance(last, BackendError):
            raise last
        raise BackendError(0, f"unreachable: {last}")

    async def heartbeat(self, bot_user: str, guild_count: int, latency_ms: int | None) -> dict[str, Any]:
        return await self._post(HEARTBEAT, {"bot_user": bot_user[:100], "version": VERSION, "guild_count": guild_count, "latency_ms": latency_ms})

    async def claim(self, limit: int, lease_seconds: int, worker: str) -> dict[str, Any]:
        return await self._post(CLAIM, {"limit": limit, "lease_seconds": lease_seconds, "worker": worker})

    async def ack(self, results: list[dict[str, Any]]) -> dict[str, Any]:
        return await self._post(ACK, {"results": results})

    async def command(self, command: str, args: dict[str, str], actor: dict[str, Any]) -> dict[str, Any]:
        # Not retried automatically: some commands change data, and the person can simply run it again.
        return await self._post(COMMANDS, {"command": command, "args": args, "actor": actor}, retry=False)
