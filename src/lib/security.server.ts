import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Json } from "@/integrations/supabase/types";

export type BotChannel = "payment" | "login" | "fraud" | "admin" | "support";
export type Severity = "low" | "medium" | "high" | "critical";

/** j***@example.com: enough to recognise an account, never the full address. */
export function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  if (!name || !domain) return "unknown";
  return `${name.slice(0, 1)}***@${domain}`;
}

/** Severity for repeated failed sign-ins from one address inside the window; null below the threshold. */
export function failedLoginSeverity(count: number): Severity | null {
  if (count >= 10) return "high";
  if (count >= 5) return "medium";
  return null;
}

/** Queues an alert for Discord and tries to post it right away. It stays queued until Discord accepts it. */
export async function enqueueBotEvent(channel: BotChannel, eventType: string, payload: Record<string, Json>) {
  const { error } = await supabaseAdmin.from("bot_events").insert({ channel, event_type: eventType, payload });
  if (error) {
    console.error("bot event not queued", error.message);
    return;
  }
  try {
    const { deliverPending } = await import("./discord.server");
    await deliverPending(5);
  } catch (e) {
    console.error("bot event stays queued", e instanceof Error ? e.message : e);
  }
}

export async function recordAudit(entry: {
  actorId: string | null;
  eventType: string;
  result: string;
  ip: string | null;
  userAgent: string | null;
  metadata: Record<string, Json>;
}) {
  const { error } = await supabaseAdmin.from("audit_logs").insert({
    actor_id: entry.actorId,
    event_type: entry.eventType,
    result: entry.result,
    ip_address: entry.ip,
    user_agent: entry.userAgent,
    metadata: entry.metadata,
  });
  if (error) console.error("audit log not written", error.message);
}

/** Stores a fraud alert and queues it for Discord. One open alert per dedupe key. */
export async function raiseAlert(alert: {
  severity: Severity;
  reason: string;
  userId: string | null;
  orderId: string | null;
  dedupeKey: string;
  metadata: Record<string, Json>;
  recommendedSteps: string;
}) {
  const { data: existing } = await supabaseAdmin
    .from("fraud_alerts")
    .select("id")
    .neq("status", "resolved")
    .eq("metadata->>dedupe_key", alert.dedupeKey)
    .limit(1);
  if (existing && existing.length > 0) return;
  const { data, error } = await supabaseAdmin
    .from("fraud_alerts")
    .insert({
      severity: alert.severity,
      reason: alert.reason,
      user_id: alert.userId,
      order_id: alert.orderId,
      metadata: { ...alert.metadata, dedupe_key: alert.dedupeKey },
      recommended_steps: alert.recommendedSteps,
    })
    .select("id, created_at")
    .single();
  if (error) {
    console.error("fraud alert not stored", error.message);
    return;
  }
  await enqueueBotEvent("fraud", "fraud.alert", {
    alert_id: data.id,
    severity: alert.severity,
    reason: alert.reason,
    account_id: alert.userId,
    order_id: alert.orderId,
    recommended_steps: alert.recommendedSteps,
    timestamp: data.created_at,
  });
}

export async function checkFailedLogins(ip: string | null, email: string) {
  if (!ip) return;
  const since = new Date(Date.now() - 15 * 60_000).toISOString();
  const { count } = await supabaseAdmin
    .from("audit_logs")
    .select("id", { count: "exact", head: true })
    .eq("event_type", "login.failed")
    .eq("ip_address", ip)
    .gte("created_at", since);
  const severity = failedLoginSeverity(count ?? 0);
  if (!severity) return;
  await raiseAlert({
    severity,
    reason: `${count ?? 0} failed sign-ins from one address in 15 minutes`,
    userId: null,
    orderId: null,
    dedupeKey: `failed-logins:${ip}`,
    metadata: { ip_address: ip, last_account: maskEmail(email), attempts: count ?? 0 },
    recommendedSteps:
      "Review the sign-in log for this address, check whether the targeted accounts are real, and contact the account owner before taking action.",
  });
}
