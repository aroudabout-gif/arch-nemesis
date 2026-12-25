"""ARCH NEMESIS Discord bot. Start with: python main.py"""

from __future__ import annotations

import logging
import sys

import discord

from bot.client import NemesisBot
from bot.config import ConfigError, load


def main() -> int:
    try:
        settings = load()
    except ConfigError as exc:
        print(f"Configuration error: {exc}", file=sys.stderr)
        return 2
    logging.basicConfig(level=getattr(logging, settings.log_level, logging.INFO), format="%(asctime)s %(levelname)s %(name)s: %(message)s", stream=sys.stdout)
    bot = NemesisBot(settings)
    try:
        bot.run(settings.token, log_handler=None)
    except discord.LoginFailure:
        print("Discord refused the bot token. Check DISCORD_BOT_TOKEN.", file=sys.stderr)
        return 3
    return 0


if __name__ == "__main__":
    sys.exit(main())
