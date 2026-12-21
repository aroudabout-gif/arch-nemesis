import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AdminPage, logAdmin, Panel } from "@/components/admin/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/bot")({ component: BotPage });

const FIELDS = [
  ["guild_id", "Discord server ID"],
  ["payment_channel_id", "Payment log channel ID"],
  ["login_channel_id", "Login log channel ID"],
  ["fraud_channel_id", "Fraud alert channel ID"],
  ["admin_channel_id", "Admin activity channel ID"],
  ["support_channel_id", "Support notification channel ID"],
] as const;
type Field = (typeof FIELDS)[number][0];
const SNOWFLAKE = /^\d{15,22}$/;

async function countEvents(filter: { channel?: string; status?: string }) {
  let q = supabase.from("bot_events").select("id", { count: "exact", head: true });
  if (filter.channel) q = q.eq("channel", filter.channel);
  if (filter.status) q = q.eq("status", filter.status);
  const { count } = await q;
  return count ?? 0;
}

function BotPage() {
  const { isOwner } = useAuth();
  const qc = useQueryClient();
  const settings = useQuery({
    queryKey: ["bot-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("bot_settings").select("*").maybeSingle();
      if (error) throw error;
      return data;
    },
    refetchInterval: 30_000,
  });
  const counts = useQuery({
    queryKey: ["bot-counts"],
    queryFn: async () => {
      const [payment, login, fraud, failed, pending] = await Promise.all([
        countEvents({ channel: "payment" }),
        countEvents({ channel: "login" }),
        countEvents({ channel: "fraud" }),
        countEvents({ status: "failed" }),
        countEvents({ status: "pending" }),
      ]);
      return { payment, login, fraud, failed, pending };
    },
    refetchInterval: 30_000,
  });
  const [form, setForm] = useState<Record<Field, string>>({ guild_id: "", payment_channel_id: "", login_channel_id: "", fraud_channel_id: "", admin_channel_id: "", support_channel_id: "" });
  const [roles, setRoles] = useState("");
  useEffect(() => {
    const s = settings.data;
    if (!s) return;
    setForm({
      guild_id: s.guild_id,
      payment_channel_id: s.payment_channel_id,
      login_channel_id: s.login_channel_id,
      fraud_channel_id: s.fraud_channel_id,
      admin_channel_id: s.admin_channel_id,
      support_channel_id: s.support_channel_id,
    });
    setRoles(s.authorized_role_ids.join(", "));
  }, [settings.data]);

  const save = useMutation({
    mutationFn: async () => {
      const roleIds = roles.split(/[\s,]+/).filter(Boolean);
      const bad = [...Object.values(form).filter(Boolean), ...roleIds].find((v) => !SNOWFLAKE.test(v));
      if (bad) throw new Error(`"${bad}" isn't a Discord ID. IDs are 15–22 digits.`);
      const { error } = await supabase.from("bot_settings").update({ ...form, authorized_role_ids: roleIds }).eq("id", true);
      if (error) throw new Error("The settings couldn't be saved");
      await logAdmin("bot.settings_changed", "bot_settings", "bot");
    },
    onSuccess: () => {
      toast.success("Bot settings saved");
      void qc.invalidateQueries({ queryKey: ["bot-settings"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "The settings couldn't be saved"),
  });

  const s = settings.data;
  const beat = s?.last_heartbeat_at ? new Date(s.last_heartbeat_at).getTime() : 0;
  const online = beat > 0 && Date.now() - beat < 120_000;
  const c = counts.data;
  return (
    <AdminPage title="Discord bot" lead="ARCH NEMESIS SECURITY BOT — status, delivery and channel routing.">
      <div className="space-y-6">
        <Panel>
          {settings.isLoading || !s ? (
            <Skeleton className="h-24" />
          ) : (
            <div className="grid gap-5 sm:grid-cols-[auto_minmax(0,1fr)]">
              <div className="grid size-16 place-items-center overflow-hidden rounded-full bg-primary font-display text-xl font-extrabold text-primary-foreground">
                {s.bot_avatar_url ? <img src={s.bot_avatar_url} alt="" className="size-full object-cover" /> : "AN"}
              </div>
              <div className="min-w-0">
                <p className="text-lg font-bold">{s.bot_name}</p>
                <p className="mt-1 flex items-center gap-2 text-sm">
                  <span className={`size-2.5 rounded-full ${online ? "bg-success" : "bg-muted-foreground"}`} />
                  {online ? "Online" : beat > 0 ? "Offline" : "Not connected — the bot has never checked in"}
                </p>
                <dl className="mt-3 grid gap-x-8 gap-y-1 text-sm text-muted-foreground sm:grid-cols-2">
                  <div>Server: <span className="text-foreground">{s.guild_name || "—"}</span></div>
                  <div>Last heartbeat: <span className="text-foreground">{s.last_heartbeat_at ? formatDate(s.last_heartbeat_at) : "never"}</span></div>
                  <div>Last delivery: <span className="text-foreground">{s.last_delivery_at ? formatDate(s.last_delivery_at) : "never"}</span></div>
                  <div>Waiting in queue: <span className="text-foreground">{c?.pending ?? "…"}</span></div>
                </dl>
              </div>
            </div>
          )}
        </Panel>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            ["Payment logs", c?.payment],
            ["Login logs", c?.login],
            ["Fraud alerts", c?.fraud],
            ["Failed deliveries", c?.failed],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-2 font-display text-2xl font-bold tabular-nums">{value ?? "…"}</p>
            </div>
          ))}
        </div>
        <Panel title="Channel routing">
          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            {FIELDS.map(([key, label]) => (
              <div key={key} className="space-y-1.5">
                <Label htmlFor={key}>{label}</Label>
                <Input id={key} inputMode="numeric" value={form[key]} disabled={!isOwner} onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value.trim() }))} />
              </div>
            ))}
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="roles">Authorized Discord role IDs, separated by commas</Label>
              <Input id="roles" value={roles} disabled={!isOwner} onChange={(e) => setRoles(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              {isOwner ? <Button type="submit" disabled={save.isPending}>Save routing</Button> : <p className="text-sm text-muted-foreground">Only the owner can change bot settings.</p>}
            </div>
          </form>
        </Panel>
        <Panel title="What the bot needs">
          <p className="text-sm text-muted-foreground">
            The bot runs as its own service. It needs a Discord bot token and a shared signing secret, both kept as server-side secrets — never
            entered on this page. Events are queued here whether or not the bot is running, and are delivered when it connects.
          </p>
        </Panel>
      </div>
    </AdminPage>
  );
}
