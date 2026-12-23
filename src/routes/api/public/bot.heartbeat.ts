import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { authenticateBot, botJson, parseJson, pruneNonces } from "@/lib/bot-auth.server";
import { botConfig } from "@/lib/bot-queue.server";

const Heartbeat = z.object({
  bot_user: z.string().max(100),
  version: z.string().max(40),
  guild_count: z.number().int().min(0).max(100000),
  latency_ms: z.number().int().min(0).max(600000).nullable(),
});

// Called by the Discord bot service only (see discord-bot/README.md). Signed with the shared secret.
export const Route = createFileRoute("/api/public/bot/heartbeat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = await authenticateBot(request);
        if (!auth.ok) return auth.response;
        const parsed = Heartbeat.safeParse(parseJson(auth.body));
        if (!parsed.success) return botJson({ ok: false, error: "invalid_body" }, 400);
        const { error } = await supabaseAdmin
          .from("bot_settings")
          .update({
            last_heartbeat_at: new Date().toISOString(),
            bot_user: parsed.data.bot_user,
            bot_version: parsed.data.version,
            bot_guild_count: parsed.data.guild_count,
            bot_latency_ms: parsed.data.latency_ms,
          })
          .eq("id", true);
        if (error) {
          console.error("bot heartbeat not stored", error.message);
          return botJson({ ok: false, error: "heartbeat_not_stored" }, 500);
        }
        await pruneNonces();
        return botJson({ ok: true, server_time: new Date().toISOString(), config: await botConfig() });
      },
    },
  },
});
