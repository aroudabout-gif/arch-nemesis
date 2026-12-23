import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { authenticateBot, botJson, parseJson } from "@/lib/bot-auth.server";
import { acknowledge } from "@/lib/bot-queue.server";

const Ack = z.object({
  results: z
    .array(
      z.object({
        id: z.string().uuid(),
        ok: z.boolean(),
        message_id: z.string().regex(/^\d{15,22}$/).optional(),
        error: z.string().max(500).optional(),
      }),
    )
    .min(1)
    .max(25),
});

// The bot reports which claimed alerts it posted and which it could not.
export const Route = createFileRoute("/api/public/bot/events/ack")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = await authenticateBot(request);
        if (!auth.ok) return auth.response;
        const parsed = Ack.safeParse(parseJson(auth.body));
        if (!parsed.success) return botJson({ ok: false, error: "invalid_body" }, 400);
        return botJson({ ok: true, ...(await acknowledge(parsed.data.results)) });
      },
    },
  },
});
