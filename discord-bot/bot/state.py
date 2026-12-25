"""Remembers which events this bot already posted, so a re-claimed event is never posted twice."""

from __future__ import annotations

import json
import logging
import os
from collections import OrderedDict

log = logging.getLogger("an.state")


class SeenStore:
    def __init__(self, directory: str | None, capacity: int = 5000):
        self._path = os.path.join(directory, "posted-events.json") if directory else None
        self._capacity = capacity
        self._items: OrderedDict[str, str] = OrderedDict()
        if self._path and os.path.exists(self._path):
            try:
                with open(self._path, encoding="utf-8") as handle:
                    for event_id, message_id in json.load(handle):
                        self._items[str(event_id)] = str(message_id)
            except (OSError, ValueError, TypeError) as exc:
                log.warning("posted-event history could not be read, starting empty: %s", exc)

    def get(self, event_id: str) -> str | None:
        return self._items.get(event_id)

    def add(self, event_id: str, message_id: str) -> None:
        self._items[event_id] = message_id
        self._items.move_to_end(event_id)
        while len(self._items) > self._capacity:
            self._items.popitem(last=False)
        self._save()

    def _save(self) -> None:
        if not self._path:
            return
        try:
            os.makedirs(os.path.dirname(self._path), exist_ok=True)
            temp = self._path + ".tmp"
            with open(temp, "w", encoding="utf-8") as handle:
                json.dump(list(self._items.items()), handle)
            os.replace(temp, self._path)
        except OSError as exc:
            log.warning("posted-event history could not be saved: %s", exc)
