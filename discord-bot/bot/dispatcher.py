"""Claims waiting events from the website, posts them to Discord and reports the outcome."""

from __future__ import annotations

import asyncio
import logging
from typing import Any, Awaitable, Callable, Protocol

from .api import BackendError
from .state import SeenStore

log = logging.getLogger("an.dispatch")

ACK_BATCH = 25
MAX_BACKOFF = 120.0


class EventApi(Protocol):
    async def claim(self, limit: int, lease_seconds: int, worker: str) -> dict[str, Any]: ...
    async def ack(self, results: list[dict[str, Any]]) -> dict[str, Any]: ...


class DeliveryError(Exception):
    """Discord refused or could not take the message."""


# Posts one event to a channel and returns the Discord message id.
Sender = Callable[[str, dict[str, Any]], Awaitable[str]]


class Dispatcher:
    def __init__(self, api: EventApi, send: Sender, seen: SeenStore, *, limit: int, lease_seconds: int, worker: str):
        self._api = api
        self._send = send
        self._seen = seen
        self._limit = limit
        self._lease = lease_seconds
        self._worker = worker
        # Outcomes the website has not confirmed receiving yet. Sent again before anything new is claimed.
        self.unacked: list[dict[str, Any]] = []

    async def _flush(self) -> None:
        while self.unacked:
            batch = self.unacked[:ACK_BATCH]
            await self._api.ack(batch)
            del self.unacked[: len(batch)]

    async def _deliver(self, event: dict[str, Any]) -> dict[str, Any]:
        event_id = str(event.get("id"))
        already = self._seen.get(event_id)
        if already is not None:
            # Posted earlier but the website never heard: report it again, do not post it again.
            log.info("event %s was already posted as message %s", event_id, already)
            return {"id": event_id, "ok": True, "message_id": already}
        channel_id = str(event.get("channel_id") or "")
        if not channel_id.isdigit():
            return {"id": event_id, "ok": False, "error": "No Discord channel is chosen for this kind of alert"}
        try:
            message_id = await self._send(channel_id, event)
        except DeliveryError as exc:
            log.warning("event %s not posted: %s", event_id, exc)
            return {"id": event_id, "ok": False, "error": str(exc)[:500]}
        self._seen.add(event_id, message_id)
        return {"id": event_id, "ok": True, "message_id": message_id}

    async def run_once(self) -> int:
        """One round. Returns how many events were claimed. Raises BackendError when the website can't be reached."""
        await self._flush()
        claimed = await self._api.claim(self._limit, self._lease, self._worker)
        events = claimed.get("events") or []
        for event in events:
            self.unacked.append(await self._deliver(event))
        await self._flush()
        return len(events)

    async def run_forever(self, interval: float) -> None:
        failures = 0
        while True:
            try:
                count = await self.run_once()
                failures = 0
                # A full batch means more is probably waiting.
                delay = 0.5 if count >= self._limit else interval
            except BackendError as exc:
                failures += 1
                delay = min(interval * 2**failures, MAX_BACKOFF)
                log.error("event round failed (%s); %d outcome(s) kept for the next try in %.0fs", exc, len(self.unacked), delay)
            except asyncio.CancelledError:
                raise
            except Exception:  # noqa: BLE001 - the loop must survive anything
                failures += 1
                delay = min(interval * 2**failures, MAX_BACKOFF)
                log.exception("unexpected error in the event loop; next try in %.0fs", delay)
            await asyncio.sleep(delay)
