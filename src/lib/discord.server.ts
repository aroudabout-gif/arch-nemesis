import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Json } from "@/integrations/supabase/types";

import { botIsOnline } from "./bot-auth.server";
import { MAX_ATTEMPTS } from "./bot-queue.server";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/discord";

const CHANNELS = ["payment", "login", "fraud", "admin", "support"] as const;
export type AlertChannel = (typeof CHANNELS)[number];

export function discordConfigured(): boolean {
  return Boolean(process.env["LOVABLE_API_KEY"] && process.env["DISCORD_API_KEY"]);
}

async function discord(path: string, init?: { method: string; body: unknown }): Promise<Response> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const discordKey = process.env["DISCORD_API_KEY"];
  if (!lovableKey || !discordKey) throw new Error("Discord is not connected");
  return fetch(`${GATEWAY_URL}/${path}`, {
    method: init?.method ?? "GET",
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": discordKey,
      "Content-Type": "application/json",
    },
    ...(init ? { body: JSON.stringify(init.body) } : {}),
  });
}

async function readJson<T>(response: Response, what: string): Promise<T> {
  if (!response.ok) {
    const body = await response.text();
    console.error(`Discord ${what} failed [${response.status}]: ${body}`);
    throw new Error(`Discord ${what} failed [${response.status}]: ${body.slice(0, 300)}`);
  }
  return (await response.json()) as T;
}

export async function listServers(): Promise<{ id: string; name: string }[]> {
  const rows = await readJson<{ id: string; name: string }[]>(await discord("users/@me/guilds?limit=200"), "server list");
  return rows.map((g) => ({ id: g.id, name: g.name }));
}

/** Text and announcement channels of one server, in Discord's own order. */
export async function listChannels(guildId: string): Promise<{ id: string; name: string }[]> {
  const rows = await readJson<{ id: string; name: string; type: number; position: number }[]>(
    await discord(`guilds/${guildId}/channels`),
    "channel list",
  );
  return rows
    .filter((c) => c.type === 0 || c.type === 5)
    .sort((a, b) => a.position - b.position)
    .map((c) => ({ id: c.id, name: c.name }));
}

export async function sendMessage(channelId: string, content: string): Promise<Response> {
  return discord(`channels/${channelId}/messages`, {
    method: "POST",
    body: { content: content.slice(0, 2000), allowed_mentions: { parse: [] } },
  });
}

const TITLES: Record<string, string> = {
  "order.created": "🧾 New order",
  "payment.verified": "✅ Robux payment verified by Roblox",
  "login.success": "🔓 Sign-in",
  "login.failed": "⚠️ Failed sign-in",
  "fraud.alert": "🚨 Fraud alert",
};

/** Turns a queued event into the text posted in Discord. */
export function formatEvent(eventType: string, payload: Json): string {
  const title = TITLES[eventType] ?? `🔔 ${eventType}`;
  const lines: string[] = [`**${title}**`];
  if (payload && typeof payload === "object" && !Array.isArray(payload)) {
    for (const [key, value] of Object.entries(payload)) {
      if (value === null || value === undefined || value === "") continue;
      const text = typeof value === "object" ? JSON.stringify(value) : String(value);
      lines.push(`${key.replace(/_/g, " ")}: ${text.replace(/[`*_~|@]/g, "")}`);
    }
  }
  return lines.join("\n");
}

function channelFor(settings: Record<string, unknown>, channel: string): string {
  const value = settings[`${channel}_channel_id`];
  return typeof value === "string" ? value : "";
}

/**
 * Posts waiting alerts to their Discord channels. Alerts whose channel is not chosen yet stay queued.
 * Each alert is claimed first, so two requests running at once never post it twice.
 */
export async function deliverPending(limit = 10): Promise<{ delivered: number; failed: number }> {
  const result = { delivered: 0, failed: 0 };
  if (!discordConfigured()) return result;
  const { data: settings } = await supabaseAdmin.from("bot_settings").select("*").maybeSingle();
  if (!settings) return result;
  // While the bot service is reporting in, it posts the alerts (as embeds); posting here too would double them.
  if (botIsOnline(settings.last_heartbeat_at)) return result;
  const routed = CHANNELS.filter((c) => channelFor(settings, c) !== "");
  if (routed.length === 0) return result;

  const now = new Date();
  const { data: events } = await supabaseAdmin
    .from("bot_events")
    .select("id, channel, event_type, payload, attempts")
    .eq("status", "pending")
    .in("channel", routed)
    .lte("next_attempt_at", now.toISOString())
    .order("created_at", { ascending: true })
    .limit(limit);

  for (const event of events ?? []) {
    const hold = new Date(Date.now() + 2 * 60_000).toISOString();
    const { data: claimed } = await supabaseAdmin
      .from("bot_events")
      .update({ next_attempt_at: hold })
      .eq("id", event.id)
      .eq("status", "pending")
      .lte("next_attempt_at", now.toISOString())
      .select("id");
    if (!claimed || claimed.length === 0) continue;

    let error: string | null = null;
    let rateLimited = false;
    try {
      const response = await sendMessage(channelFor(settings, event.channel), formatEvent(event.event_type, event.payload));
      if (!response.ok) {
        error = `[${response.status}] ${(await response.text()).slice(0, 300)}`;
        rateLimited = response.status === 429;
      }
    } catch (e) {
      error = e instanceof Error ? e.message : "request failed";
    }

    if (error === null) {
      result.delivered += 1;
      await supabaseAdmin
        .from("bot_events")
        .update({ status: "delivered", delivered_at: new Date().toISOString(), last_error: null, attempts: event.attempts + 1 })
        .eq("id", event.id);
      continue;
    }
    console.error(`Discord alert ${event.id} not delivered: ${error}`);
    const attempts = event.attempts + 1;
    const givenUp = attempts >= MAX_ATTEMPTS;
    if (givenUp) result.failed += 1;
    await supabaseAdmin
      .from("bot_events")
      .update({
        attempts,
        last_error: error,
        status: givenUp ? "failed" : "pending",
        next_attempt_at: new Date(Date.now() + attempts * 5 * 60_000).toISOString(),
      })
      .eq("id", event.id);
    if (rateLimited) break;
  }

  if (result.delivered > 0) {
    await supabaseAdmin.from("bot_settings").update({ last_delivery_at: new Date().toISOString() }).eq("id", true);
  }
  return result;
}
