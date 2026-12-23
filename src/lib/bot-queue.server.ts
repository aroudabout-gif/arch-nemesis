import { supabaseAdmin } from "@/integrations/supabase/client.server";

/** A queued alert is given up on after this many failed tries. */
export const MAX_ATTEMPTS = 5;

/** Minutes to wait before the next try, by how many tries have failed: 1, 2, 4, 8. */
export function retryDelayMinutes(attempts: number): number {
  return Math.min(2 ** Math.max(attempts - 1, 0), 30);
}

export type AckResult = { id: string; ok: boolean; message_id?: string | undefined; error?: string | undefined };

/** Records what the bot did with the alerts it claimed. Only alerts still held by a claim are touched. */
export async function acknowledge(results: AckResult[]): Promise<{ delivered: number; retrying: number; failed: number; ignored: number }> {
  const summary = { delivered: 0, retrying: 0, failed: 0, ignored: 0 };
  for (const r of results) {
    if (r.ok) {
      const { data } = await supabaseAdmin
        .from("bot_events")
        .update({ status: "delivered", delivered_at: new Date().toISOString(), last_error: null, claimed_until: null, discord_message_id: r.message_id ?? null })
        .eq("id", r.id)
        .eq("status", "processing")
        .select("id");
      if (data && data.length > 0) summary.delivered += 1;
      else summary.ignored += 1;
      continue;
    }
    const { data: row } = await supabaseAdmin.from("bot_events").select("attempts").eq("id", r.id).eq("status", "processing").maybeSingle();
    if (!row) {
      summary.ignored += 1;
      continue;
    }
    const givenUp = row.attempts >= MAX_ATTEMPTS;
    await supabaseAdmin
      .from("bot_events")
      .update({
        status: givenUp ? "failed" : "pending",
        last_error: (r.error ?? "The bot could not post this alert").slice(0, 500),
        claimed_until: null,
        next_attempt_at: new Date(Date.now() + retryDelayMinutes(row.attempts) * 60_000).toISOString(),
      })
      .eq("id", r.id)
      .eq("status", "processing");
    if (givenUp) summary.failed += 1;
    else summary.retrying += 1;
  }
  if (summary.delivered > 0) {
    await supabaseAdmin.from("bot_settings").update({ last_delivery_at: new Date().toISOString() }).eq("id", true);
  }
  return summary;
}

/** What the bot needs to route alerts and authorize slash commands. IDs only, no secrets. */
export async function botConfig() {
  const { data: s } = await supabaseAdmin.from("bot_settings").select("*").maybeSingle();
  return {
    guild_id: s?.guild_id ?? "",
    channels: {
      payment: s?.payment_channel_id ?? "",
      login: s?.login_channel_id ?? "",
      fraud: s?.fraud_channel_id ?? "",
      admin: s?.admin_channel_id ?? "",
      support: s?.support_channel_id ?? "",
    },
    authorized_role_ids: s?.authorized_role_ids ?? [],
  };
}
