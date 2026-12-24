import { z } from "zod";

import { supabaseAdmin } from "@/integrations/supabase/client.server";

import { maskEmail, recordAudit } from "./security.server";

const Snowflake = z.string().regex(/^\d{15,22}$/);

export const CommandRequest = z.object({
  command: z.enum(["stats", "order", "queue", "alerts", "resolve_alert", "retry_failed", "verify_payment"]),
  args: z.record(z.string(), z.string().max(100)).default({}),
  actor: z.object({
    discord_user_id: Snowflake,
    discord_username: z.string().max(100),
    role_ids: z.array(Snowflake).max(250),
    is_guild_admin: z.boolean(),
    guild_id: Snowflake,
  }),
});
export type CommandRequest = z.infer<typeof CommandRequest>;

/**
 * Who may run slash commands: members holding one of the authorized roles, in the configured server.
 * With no roles configured, only Discord server administrators may.
 */
export function mayRunCommands(
  settings: { guild_id: string; authorized_role_ids: string[] },
  actor: { guild_id: string; role_ids: string[]; is_guild_admin: boolean },
): boolean {
  if (settings.guild_id === "" || actor.guild_id !== settings.guild_id) return false;
  if (settings.authorized_role_ids.length === 0) return actor.is_guild_admin;
  return actor.role_ids.some((id) => settings.authorized_role_ids.includes(id));
}

type CommandResult = { ok: true; data: Record<string, unknown> } | { ok: false; status: number; error: string };

async function countByStatus(status: string): Promise<number> {
  const { count } = await supabaseAdmin.from("bot_events").select("id", { count: "exact", head: true }).eq("status", status);
  return count ?? 0;
}

async function run(req: CommandRequest): Promise<CommandResult> {
  switch (req.command) {
    case "stats": {
      const { data, error } = await supabaseAdmin.rpc("admin_dashboard_stats");
      if (error || !data || typeof data !== "object" || Array.isArray(data)) return { ok: false, status: 500, error: "stats_unavailable" };
      const { revenue_by_day: _days, ...totals } = data;
      return { ok: true, data: totals };
    }
    case "order": {
      const number = (req.args["order_number"] ?? "").trim().toUpperCase();
      if (!/^AN-\d{1,12}$/.test(number)) return { ok: false, status: 400, error: "invalid_order_number" };
      const { data: order } = await supabaseAdmin
        .from("orders")
        .select("order_number, status, total_cents, currency, customer_email, created_at, roblox_username, order_items(product_name, quantity, gamepass_id, robux_price, paid_at), payments(provider, status, transaction_ref, created_at)")
        .eq("order_number", number)
        .maybeSingle();
      if (!order) return { ok: false, status: 404, error: "order_not_found" };
      return {
        ok: true,
        data: {
          order_number: order.order_number,
          status: order.status,
          total_cents: order.total_cents,
          currency: order.currency,
          customer: maskEmail(order.customer_email),
          created_at: order.created_at,
          items: order.order_items.map((i) => ({
            name: i.product_name,
            quantity: i.quantity,
            gamepass_id: i.gamepass_id,
            robux: i.robux_price,
            roblox_confirmed_at: i.paid_at,
          })),
          roblox_username: order.roblox_username,
          // A payment is real only when a row exists here with status "succeeded"; it is written after Roblox confirms ownership.
          payment_verified: order.payments.some((p) => p.status === "succeeded"),
          payments: order.payments.map((p) => ({ provider: p.provider, status: p.status, reference: p.transaction_ref, at: p.created_at })),
        },
      };
    }
    case "verify_payment": {
      const number = (req.args["order_number"] ?? "").trim().toUpperCase();
      if (!/^AN-\d{1,12}$/.test(number)) return { ok: false, status: 400, error: "invalid_order_number" };
      const { data: order } = await supabaseAdmin.from("orders").select("id").eq("order_number", number).maybeSingle();
      if (!order) return { ok: false, status: 404, error: "order_not_found" };
      // Asks Roblox right now; the order is marked paid only if Roblox says the gamepass is owned.
      const { settleRobuxOrder } = await import("./robux.server");
      const result = await settleRobuxOrder(order.id, `discord:${req.actor.discord_user_id}`);
      return {
        ok: true,
        data: {
          order_number: number,
          result: result.state,
          payment_verified: result.state === "paid" || result.state === "already_paid",
          roblox_username: result.robloxUsername,
          items: result.items.map((i) => ({ name: i.name, gamepass_id: i.gamepassId, robux: i.robux, owned_on_roblox: i.owned })),
        },
      };
    }
    case "queue": {
      const [pending, processing, delivered, failed] = await Promise.all(["pending", "processing", "delivered", "failed"].map(countByStatus));
      return { ok: true, data: { pending, processing, delivered, failed } };
    }
    case "alerts": {
      const { data } = await supabaseAdmin
        .from("fraud_alerts")
        .select("id, severity, reason, status, created_at")
        .neq("status", "resolved")
        .order("created_at", { ascending: false })
        .limit(10);
      return { ok: true, data: { alerts: data ?? [] } };
    }
    case "resolve_alert": {
      const id = req.args["alert_id"] ?? "";
      if (!z.string().uuid().safeParse(id).success) return { ok: false, status: 400, error: "invalid_alert_id" };
      const { data } = await supabaseAdmin
        .from("fraud_alerts")
        .update({ status: "resolved", handled_by_discord_id: req.actor.discord_user_id, handled_at: new Date().toISOString() })
        .eq("id", id)
        .neq("status", "resolved")
        .select("id, reason");
      const row = data?.[0];
      if (!row) return { ok: false, status: 404, error: "alert_not_found_or_already_resolved" };
      return { ok: true, data: { alert_id: row.id, reason: row.reason } };
    }
    case "retry_failed": {
      const { data } = await supabaseAdmin
        .from("bot_events")
        .update({ status: "pending", attempts: 0, last_error: null, next_attempt_at: new Date().toISOString() })
        .eq("status", "failed")
        .select("id");
      return { ok: true, data: { requeued: data?.length ?? 0 } };
    }
  }
}

/** Runs one slash command for the bot after checking the Discord member is allowed to. Every call is written to the audit log. */
export async function runBotCommand(req: CommandRequest): Promise<CommandResult> {
  const { data: settings } = await supabaseAdmin.from("bot_settings").select("guild_id, authorized_role_ids").maybeSingle();
  const allowed = settings ? mayRunCommands(settings, req.actor) : false;
  const result: CommandResult = allowed ? await run(req) : { ok: false, status: 403, error: "not_authorized" };
  await recordAudit({
    actorId: null,
    eventType: `bot.command.${req.command}`,
    result: result.ok ? "success" : result.error,
    ip: null,
    userAgent: "discord-bot",
    metadata: { discord_user_id: req.actor.discord_user_id, discord_username: req.actor.discord_username, args: req.args },
  });
  return result;
}
