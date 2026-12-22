import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { deliverPending, discordConfigured, listChannels, listServers, sendMessage } from "./discord.server";

const Snowflake = z.string().regex(/^\d{15,22}$/);

type Named = { id: string; name: string };
export type DiscordStatus = { connected: boolean; error: string | null; servers: Named[]; channels: Named[] };

/** The servers the bot has joined and the channels of the chosen one. Admins only. */
export const getDiscordStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ guildId: z.union([Snowflake, z.literal("")]) }).parse(d))
  .handler(async ({ data, context }): Promise<DiscordStatus> => {
    const { data: admin } = await context.supabase.rpc("is_admin", { _user_id: context.userId });
    if (!admin) throw new Error("Forbidden");
    if (!discordConfigured()) return { connected: false, error: null, servers: [], channels: [] };
    try {
      const servers = await listServers();
      const guildId = data.guildId || (servers.length === 1 ? (servers[0]?.id ?? "") : "");
      const channels = guildId && servers.some((s) => s.id === guildId) ? await listChannels(guildId) : [];
      return { connected: true, error: null, servers, channels };
    } catch (e) {
      return { connected: false, error: e instanceof Error ? e.message : "Discord could not be reached", servers: [], channels: [] };
    }
  });

/** Posts a test message to one channel so the owner can see the bot can write there. */
export const sendDiscordTest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ channelId: Snowflake }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: admin } = await context.supabase.rpc("is_admin", { _user_id: context.userId });
    if (!admin) throw new Error("Forbidden");
    try {
      const response = await sendMessage(data.channelId, "✅ **ARCH NEMESIS** is connected. Alerts for this channel will appear here.");
      if (response.ok) return { ok: true as const };
      const body = await response.text();
      console.error(`Discord test failed [${response.status}]: ${body}`);
      return { ok: false as const, error: `Discord refused the message [${response.status}]: ${body.slice(0, 200)}` };
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : "Discord could not be reached" };
    }
  });

/** Sends the alerts that are waiting in the queue. */
export const deliverQueuedAlerts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: admin } = await context.supabase.rpc("is_admin", { _user_id: context.userId });
    if (!admin) throw new Error("Forbidden");
    return deliverPending(25);
  });
