import { createFileRoute } from "@tanstack/react-router";

import { authenticateBot, botJson, parseJson } from "@/lib/bot-auth.server";
import { CommandRequest, runBotCommand } from "@/lib/bot-commands.server";

// Runs a slash command for the bot. The Discord member's roles are checked again here before anything is read or changed.
export const Route = createFileRoute("/api/public/bot/commands")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = await authenticateBot(request);
        if (!auth.ok) return auth.response;
        const parsed = CommandRequest.safeParse(parseJson(auth.body));
        if (!parsed.success) return botJson({ ok: false, error: "invalid_body" }, 400);
        const result = await runBotCommand(parsed.data);
        return result.ok ? botJson({ ok: true, data: result.data }) : botJson({ ok: false, error: result.error }, result.status);
      },
    },
  },
});
