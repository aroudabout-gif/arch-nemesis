import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { authenticateBot, botJson, parseJson } from "@/lib/bot-auth.server";
import { botConfig } from "@/lib/bot-queue.server";

const Claim = z.object({
  limit: z.number().int().min(1).max(25).default(10),
  lease_seconds: z.number().int().min(30).max(600).default(120),
  worker: z.string().min(1).max(80),
});

// Hands the bot the next waiting alerts and holds them for it, so no alert is posted twice.
export const Route = createFileRoute("/api/public/bot/events/claim")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = await authenticateBot(request);
        if (!auth.ok) return auth.response;
        const parsed = Claim.safeParse(parseJson(auth.body));
        if (!parsed.success) return botJson({ ok: false, error: "invalid_body" }, 400);
        const { data, error } = await supabaseAdmin.rpc("claim_bot_events", {
          _limit: parsed.data.limit,
          _lease_seconds: parsed.data.lease_seconds,
          _worker: parsed.data.worker,
        });
        if (error) {
          console.error("bot events not claimed", error.message);
          return botJson({ ok: false, error: "queue_unavailable" }, 500);
        }
        const config = await botConfig();
        return botJson({
          ok: true,
          config,
          events: (data ?? []).map((e) => ({
            id: e.id,
            event_type: e.event_type,
            channel: e.channel,
            channel_id: config.channels[e.channel as keyof typeof config.channels] ?? "",
            payload: e.payload,
            attempts: e.attempts,
            created_at: e.created_at,
            claimed_until: e.claimed_until,
          })),
        });
      },
    },
  },
});
