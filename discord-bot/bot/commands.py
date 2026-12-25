"""Slash commands. The bot only relays them: the website checks the member's roles and does the work."""

from __future__ import annotations

import logging
from typing import Any

import discord
from discord import app_commands

from .api import BackendClient, BackendError
from .embeds import BLUE, GREEN, RED, AMBER, clean, label

log = logging.getLogger("an.commands")

ERRORS = {
    "not_authorized": "You're not allowed to use ARCH NEMESIS commands. Ask the store owner to add one of your roles on the website's Discord bot page.",
    "order_not_found": "No order has that number.",
    "invalid_order_number": "Order numbers look like AN-1001.",
    "invalid_alert_id": "That isn't an alert ID. Copy it from `/nemesis alerts`.",
    "alert_not_found_or_already_resolved": "That alert doesn't exist or is already resolved.",
    "stats_unavailable": "The store figures couldn't be read right now.",
    "bot_secret_not_configured": "The website has no shared secret saved yet, so it refuses the bot.",
    "bad_signature": "The website refused the bot's signature. The shared secret on Railway and on the website must be identical.",
    "timestamp_outside_window": "The website refused the request because the bot's clock is more than 5 minutes off.",
}

PAYMENT_RESULTS = {
    "paid": "Roblox confirms the gamepass is owned. The order is now paid and its products were released.",
    "already_paid": "This order was already confirmed and paid.",
    "waiting": "Roblox says the buyer does not own the gamepass yet. Nothing was released.",
    "closed": "This order is closed (failed, refunded or cancelled), so it can't be paid.",
    "not_robux": "This order isn't a Robux order.",
    "not_found": "No order has that number.",
    "roblox_unavailable": "Roblox didn't answer, so nothing was confirmed. Try again shortly.",
    "gamepass_already_used": "That gamepass purchase already paid for another order. A fraud alert was raised and nothing was released.",
}


def actor_of(interaction: discord.Interaction) -> dict[str, Any] | None:
    member = interaction.user
    if interaction.guild_id is None or not isinstance(member, discord.Member):
        return None
    return {
        "discord_user_id": str(member.id),
        "discord_username": str(member)[:100],
        "role_ids": [str(role.id) for role in member.roles][:250],
        "is_guild_admin": member.guild_permissions.administrator,
        "guild_id": str(interaction.guild_id),
    }


def _fields(embed: discord.Embed, data: dict[str, Any], skip: tuple[str, ...] = ()) -> None:
    for key, value in data.items():
        if key in skip or value is None or value == "" or len(embed.fields) >= 24:
            continue
        if key in ("total_cents", "revenue_cents") and isinstance(value, (int, float)):
            text = f"{value / 100:,.2f} {clean(data.get('currency', ''), 8)}".strip()
        else:
            text = clean(value)
        embed.add_field(name=label(key), value=text or "—", inline=len(text) <= 40)


def _order_embed(data: dict[str, Any]) -> discord.Embed:
    verified = data.get("payment_verified") is True
    embed = discord.Embed(
        title=f"Order {clean(data.get('order_number', ''), 40)}",
        description="✅ **A real payment is confirmed for this order.**" if verified else "❌ **No confirmed payment for this order.**",
        colour=GREEN if verified else AMBER,
    )
    _fields(embed, data, skip=("order_number", "payment_verified", "items", "payments", "currency"))
    for item in data.get("items") or []:
        if not isinstance(item, dict):
            continue
        parts = [f"× {item.get('quantity')}" if item.get("quantity") else ""]
        if item.get("gamepass_id"):
            parts.append(f"gamepass {item['gamepass_id']}")
        if item.get("robux") is not None:
            parts.append(f"{item['robux']} Robux")
        if "owned_on_roblox" in item:
            parts.append("owned on Roblox" if item["owned_on_roblox"] else "not owned on Roblox")
        if item.get("roblox_confirmed_at"):
            parts.append("confirmed by Roblox")
        embed.add_field(name=clean(item.get("name", "Item"), 200) or "Item", value=clean(", ".join(p for p in parts if p)) or "—", inline=False)
    for payment in data.get("payments") or []:
        if isinstance(payment, dict):
            embed.add_field(name="Payment record", value=clean(f"{payment.get('provider')} · {payment.get('status')} · {payment.get('reference')}"), inline=False)
    return embed


def build_group(api: BackendClient) -> app_commands.Group:
    group = app_commands.Group(name="nemesis", description="ARCH NEMESIS store commands", guild_only=True)

    async def call(interaction: discord.Interaction, command: str, args: dict[str, str]) -> dict[str, Any] | None:
        """Runs one command on the website. Replies with the reason and returns None when it is refused."""
        await interaction.response.defer(ephemeral=True, thinking=True)
        actor = actor_of(interaction)
        if actor is None:
            await interaction.followup.send("Use this command inside the store's Discord server.", ephemeral=True)
            return None
        try:
            return (await api.command(command, args, actor)).get("data") or {}
        except BackendError as exc:
            log.warning("command %s by %s refused: %s", command, actor["discord_user_id"], exc)
            text = ERRORS.get(exc.code, "The website couldn't be reached. Try again in a moment." if exc.status in (0, 500, 502, 503, 504) else f"The website refused the command ({clean(exc.code, 80)}).")
            await interaction.followup.send(embed=discord.Embed(description=text, colour=RED), ephemeral=True)
            return None

    @group.command(name="stats", description="Store totals: orders, revenue, customers")
    async def stats(interaction: discord.Interaction) -> None:
        data = await call(interaction, "stats", {})
        if data is None:
            return
        embed = discord.Embed(title="Store figures", colour=BLUE)
        _fields(embed, data)
        await interaction.followup.send(embed=embed, ephemeral=True)

    @group.command(name="order", description="Look up an order and whether a real payment exists")
    @app_commands.describe(order_number="For example AN-1001")
    async def order(interaction: discord.Interaction, order_number: app_commands.Range[str, 4, 20]) -> None:
        data = await call(interaction, "order", {"order_number": order_number})
        if data is not None:
            await interaction.followup.send(embed=_order_embed(data), ephemeral=True)

    @group.command(name="verify-payment", description="Ask Roblox now whether the buyer owns the gamepass for an order")
    @app_commands.describe(order_number="For example AN-1001")
    async def verify_payment(interaction: discord.Interaction, order_number: app_commands.Range[str, 4, 20]) -> None:
        data = await call(interaction, "verify_payment", {"order_number": order_number})
        if data is None:
            return
        embed = _order_embed(data)
        result = str(data.get("result", ""))
        embed.description = f"{embed.description}\n{PAYMENT_RESULTS.get(result, clean(result, 200))}"
        if result in ("gamepass_already_used", "closed"):
            embed.colour = discord.Colour(RED)
        await interaction.followup.send(embed=embed, ephemeral=True)

    @group.command(name="queue", description="How many alerts are waiting, posted or failed")
    async def queue(interaction: discord.Interaction) -> None:
        data = await call(interaction, "queue", {})
        if data is None:
            return
        embed = discord.Embed(title="Alert queue", colour=BLUE)
        _fields(embed, data)
        await interaction.followup.send(embed=embed, ephemeral=True)

    @group.command(name="alerts", description="Open fraud alerts")
    async def alerts(interaction: discord.Interaction) -> None:
        data = await call(interaction, "alerts", {})
        if data is None:
            return
        rows = [row for row in (data.get("alerts") or []) if isinstance(row, dict)]
        embed = discord.Embed(title="Open fraud alerts", colour=RED if rows else GREEN, description=None if rows else "No open alerts.")
        for row in rows[:10]:
            embed.add_field(
                name=clean(f"{str(row.get('severity', '')).upper()} · {row.get('status', '')}", 200),
                value=f"{clean(row.get('reason', ''), 800)}\n`{clean(row.get('id', ''), 40)}`",
                inline=False,
            )
        await interaction.followup.send(embed=embed, ephemeral=True)

    @group.command(name="resolve-alert", description="Mark a fraud alert as resolved")
    @app_commands.describe(alert_id="The ID shown under the alert in /nemesis alerts")
    async def resolve_alert(interaction: discord.Interaction, alert_id: app_commands.Range[str, 36, 36]) -> None:
        data = await call(interaction, "resolve_alert", {"alert_id": alert_id})
        if data is not None:
            await interaction.followup.send(embed=discord.Embed(title="Alert resolved", description=clean(data.get("reason", ""), 2000), colour=GREEN), ephemeral=True)

    @group.command(name="retry-failed", description="Put alerts that failed to post back in the queue")
    async def retry_failed(interaction: discord.Interaction) -> None:
        data = await call(interaction, "retry_failed", {})
        if data is not None:
            count = data.get("requeued", 0)
            await interaction.followup.send(embed=discord.Embed(description=f"{clean(count, 10)} alert(s) put back in the queue.", colour=GREEN), ephemeral=True)

    return group
