"""The Discord client: connects, sends heartbeats, posts events and serves slash commands."""

from __future__ import annotations

import asyncio
import logging
import math
from typing import Any

import discord
from discord import app_commands

from .api import BackendClient, BackendError
from .commands import build_group
from .config import Settings
from .dispatcher import DeliveryError, Dispatcher
from .embeds import build_embed
from .state import SeenStore

log = logging.getLogger("an.bot")


class NemesisBot(discord.Client):
    def __init__(self, settings: Settings):
        # No privileged intents: the bot only posts messages and answers slash commands.
        super().__init__(intents=discord.Intents.default(), allowed_mentions=discord.AllowedMentions.none())
        self.settings = settings
        self.api = BackendClient(settings.backend_url, settings.secret)
        self.tree = app_commands.CommandTree(self)
        self.dispatcher = Dispatcher(
            self.api,
            self._send_event,
            SeenStore(settings.state_dir),
            limit=settings.claim_limit,
            lease_seconds=settings.lease_seconds,
            worker=settings.worker,
        )
        self._synced_guild: str | None = None
        self._tasks: list[asyncio.Task[None]] = []

    async def setup_hook(self) -> None:
        await self.api.start()
        self.tree.add_command(build_group(self.api))
        self._tasks = [asyncio.create_task(self._heartbeat_loop(), name="heartbeat"), asyncio.create_task(self._event_loop(), name="events")]

    async def close(self) -> None:
        for task in self._tasks:
            task.cancel()
        await self.api.close()
        await super().close()

    async def on_ready(self) -> None:
        log.info("connected to Discord as %s in %d server(s)", self.user, len(self.guilds))

    async def _send_event(self, channel_id: str, event: dict[str, Any]) -> str:
        try:
            channel = self.get_channel(int(channel_id)) or await self.fetch_channel(int(channel_id))
            if not isinstance(channel, discord.abc.Messageable):
                raise DeliveryError(f"Channel {channel_id} can't receive messages")
            message = await channel.send(embed=build_embed(event), allowed_mentions=discord.AllowedMentions.none())
            return str(message.id)
        except discord.Forbidden as exc:
            raise DeliveryError(f"The bot isn't allowed to post in channel {channel_id} (needs View Channel, Send Messages, Embed Links)") from exc
        except discord.NotFound as exc:
            raise DeliveryError(f"Channel {channel_id} doesn't exist or the bot can't see it") from exc
        except (discord.HTTPException, asyncio.TimeoutError, OSError) as exc:
            raise DeliveryError(f"Discord didn't take the message: {exc}") from exc

    async def _sync_commands(self, guild_id: str) -> None:
        if not guild_id.isdigit() or guild_id == self._synced_guild:
            return
        guild = discord.Object(id=int(guild_id))
        try:
            self.tree.clear_commands(guild=guild)
            self.tree.copy_global_to(guild=guild)
            synced = await self.tree.sync(guild=guild)
            self._synced_guild = guild_id
            log.info("slash commands registered in server %s (%d command group)", guild_id, len(synced))
        except discord.HTTPException as exc:
            log.error("slash commands not registered in server %s: %s. Invite the bot with the applications.commands scope.", guild_id, exc)

    async def _heartbeat_loop(self) -> None:
        await self.wait_until_ready()
        while not self.is_closed():
            latency = None if math.isnan(self.latency) or math.isinf(self.latency) else max(0, round(self.latency * 1000))
            try:
                response = await self.api.heartbeat(str(self.user), len(self.guilds), latency)
                config = response.get("config") or {}
                await self._sync_commands(str(config.get("guild_id") or ""))
            except BackendError as exc:
                log.error("heartbeat refused or not delivered: %s", exc)
            await asyncio.sleep(self.settings.heartbeat_interval)

    async def _event_loop(self) -> None:
        await self.wait_until_ready()
        await self.dispatcher.run_forever(self.settings.poll_interval)
