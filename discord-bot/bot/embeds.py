"""Turns a website event into a Discord embed."""

from __future__ import annotations

from datetime import datetime
from typing import Any

import discord

RED = 0xE11D48
GREEN = 0x22C55E
AMBER = 0xF59E0B
BLUE = 0x3B82F6
GREY = 0x6B7280

EVENTS: dict[str, tuple[str, int]] = {
    "order.created": ("🧾 New order", BLUE),
    "order.pending": ("🕒 Order pending", GREY),
    "order.paid": ("💸 Order paid", GREEN),
    "order.completed": ("📦 Order completed", GREEN),
    "order.failed": ("❌ Order failed", RED),
    "order.refunded": ("↩️ Order refunded", AMBER),
    "order.cancelled": ("🚫 Order cancelled", GREY),
    "payment.verified": ("✅ Robux payment verified by Roblox", GREEN),
    "login.success": ("🔓 Sign-in", BLUE),
    "login.failed": ("⚠️ Failed sign-in", AMBER),
    "fraud.alert": ("🚨 Fraud alert", RED),
}
CHANNEL_COLOURS = {"payment": BLUE, "login": GREY, "fraud": RED, "admin": AMBER, "support": BLUE}
SEVERITY_COLOURS = {"low": BLUE, "medium": AMBER, "high": RED, "critical": 0x7F1D1D}
MONEY_KEYS = {"amount", "amount_cents", "total_cents"}
MAX_FIELDS = 24


def clean(value: Any, limit: int = 1024) -> str:
    """Event data comes from customers too, so it must not be able to format or ping anything."""
    if isinstance(value, bool):
        text = "yes" if value else "no"
    elif isinstance(value, (dict, list)):
        import json

        text = json.dumps(value, ensure_ascii=False)
    else:
        text = str(value)
    text = discord.utils.escape_mentions(discord.utils.escape_markdown(text))
    return text if len(text) <= limit else text[: limit - 1] + "…"


def label(key: str) -> str:
    words = key.replace("_", " ").strip()
    return (words[:1].upper() + words[1:])[:256] or "Value"


def _timestamp(payload: dict[str, Any]) -> datetime | None:
    raw = payload.get("timestamp")
    if not isinstance(raw, str):
        return None
    try:
        return datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError:
        return None


def build_embed(event: dict[str, Any]) -> discord.Embed:
    event_type = str(event.get("event_type", "event"))
    payload = event.get("payload")
    if not isinstance(payload, dict):
        payload = {}
    title, colour = EVENTS.get(event_type, (f"🔔 {clean(event_type, 200)}", CHANNEL_COLOURS.get(str(event.get("channel")), GREY)))
    severity = payload.get("severity")
    if isinstance(severity, str) and severity in SEVERITY_COLOURS:
        colour = SEVERITY_COLOURS[severity]

    embed = discord.Embed(title=title, colour=colour, timestamp=_timestamp(payload) or discord.utils.utcnow())
    reason = payload.get("reason")
    if isinstance(reason, str) and reason:
        embed.description = clean(reason, 2000)

    currency = payload.get("currency") if isinstance(payload.get("currency"), str) else ""
    for key, value in payload.items():
        if value is None or value == "" or key in ("timestamp", "reason"):
            continue
        if key == "currency" and any(k in payload for k in MONEY_KEYS):
            continue
        if key in MONEY_KEYS and isinstance(value, (int, float)) and not isinstance(value, bool):
            text = f"{value / 100:,.2f} {clean(currency, 8)}".strip()
            name = "Amount" if key != "total_cents" else "Total"
        else:
            text = clean(value)
            name = label(key)
        embed.add_field(name=name, value=text or "—", inline=len(text) <= 40)
        if len(embed.fields) >= MAX_FIELDS:
            break
    embed.set_footer(text=f"ARCH NEMESIS • {event_type}")
    return embed
