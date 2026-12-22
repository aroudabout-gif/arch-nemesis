import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AdminPage, logAdmin, Panel } from "@/components/admin/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { deliverQueuedAlerts, getDiscordStatus, sendDiscordTest } from "@/lib/discord.functions";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/bot")({ component: BotPage });

const CHANNEL_FIELDS = [
  ["payment_channel_id", "Payment log channel"],
  ["login_channel_id", "Login log channel"],
  ["fraud_channel_id", "Fraud alert channel"],
  ["admin_channel_id", "Admin activity channel"],
  ["support_channel_id", "Support notification channel"],
] as const;
type Field = "guild_id" | (typeof CHANNEL_FIELDS)[number][0];
const NONE = "none";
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
  const fetchStatus = useServerFn(getDiscordStatus);
  const sendTest = useServerFn(sendDiscordTest);
  const deliverNow = useServerFn(deliverQueuedAlerts);
  const discord = useQuery({
    queryKey: ["discord-status", form.guild_id],
    queryFn: () => fetchStatus({ data: { guildId: SNOWFLAKE.test(form.guild_id) ? form.guild_id : "" } }),
    enabled: settings.isSuccess,
  });
  const servers = discord.data?.servers ?? [];
  const channels = discord.data?.channels ?? [];
  const onlyServer = servers.length === 1 ? servers[0] : undefined;
  useEffect(() => {
    if (onlyServer && form.guild_id === "") setForm((p) => ({ ...p, guild_id: onlyServer.id }));
  }, [onlyServer, form.guild_id]);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["bot-settings"] });
    void qc.invalidateQueries({ queryKey: ["bot-counts"] });
  };
  const test = useMutation({
    mutationFn: (channelId: string) => sendTest({ data: { channelId } }),
    onSuccess: (r) => (r.ok ? toast.success("Test message posted in Discord") : toast.error(r.error)),
    onError: () => toast.error("The test message couldn't be sent"),
  });
  const deliver = useMutation({
    mutationFn: () => deliverNow(),
    onSuccess: (r) => {
      toast.success(r.delivered > 0 ? `${r.delivered} alert${r.delivered === 1 ? "" : "s"} posted in Discord` : "Nothing could be sent. Pick a channel for the waiting alerts first.");
      refresh();
    },
    onError: () => toast.error("The alerts couldn't be sent"),
  });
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
      const guildName = servers.find((g) => g.id === form.guild_id)?.name ?? s?.guild_name ?? "";
      const { error } = await supabase.from("bot_settings").update({ ...form, guild_name: guildName, authorized_role_ids: roleIds }).eq("id", true);
      if (error) throw new Error("The settings couldn't be saved");
      await logAdmin("bot.settings_changed", "bot_settings", "bot");
    },
    onSuccess: () => {
      toast.success("Bot settings saved");
      refresh();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "The settings couldn't be saved"),
  });

  const s = settings.data;
  const online = discord.data?.connected === true;
  const statusText = discord.isLoading
    ? "Checking Discord…"
    : online
      ? servers.length > 0
        ? "Connected"
        : "Connected, but the bot hasn't been added to a server yet"
      : (discord.data?.error ?? "Not connected — connect Discord from the chat");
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
                  <span className={`size-2.5 shrink-0 rounded-full ${online ? "bg-success" : "bg-muted-foreground"}`} />
                  <span className="min-w-0">{statusText}</span>
                </p>
                <dl className="mt-3 grid gap-x-8 gap-y-1 text-sm text-muted-foreground sm:grid-cols-2">
                  <div>Server: <span className="text-foreground">{servers.find((g) => g.id === form.guild_id)?.name ?? (s.guild_name || "—")}</span></div>
                  <div>Last delivery: <span className="text-foreground">{s.last_delivery_at ? formatDate(s.last_delivery_at) : "never"}</span></div>
                  <div>Waiting in queue: <span className="text-foreground">{c?.pending ?? "…"}</span></div>
                </dl>
                <Button className="mt-4" variant="outline" size="sm" disabled={!online || deliver.isPending || (c?.pending ?? 0) === 0} onClick={() => deliver.mutate()}>
                  Send waiting alerts now
                </Button>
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
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="guild_id">Discord server</Label>
              <Select
                value={form.guild_id || NONE}
                disabled={!isOwner}
                onValueChange={(v) =>
                  setForm({ guild_id: v === NONE ? "" : v, payment_channel_id: "", login_channel_id: "", fraud_channel_id: "", admin_channel_id: "", support_channel_id: "" })
                }
              >
                <SelectTrigger id="guild_id"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Not chosen</SelectItem>
                  {form.guild_id && !servers.some((g) => g.id === form.guild_id) && <SelectItem value={form.guild_id}>Server {form.guild_id}</SelectItem>}
                  {servers.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {CHANNEL_FIELDS.map(([key, label]) => (
              <div key={key} className="space-y-1.5">
                <Label htmlFor={key}>{label}</Label>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                  <Select value={form[key] || NONE} disabled={!isOwner} onValueChange={(v) => setForm((p) => ({ ...p, [key]: v === NONE ? "" : v }))}>
                    <SelectTrigger id={key}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>Off — don't post these</SelectItem>
                      {form[key] && !channels.some((ch) => ch.id === form[key]) && <SelectItem value={form[key]}>Channel {form[key]}</SelectItem>}
                      {channels.map((ch) => <SelectItem key={ch.id} value={ch.id}>#{ch.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Button type="button" variant="outline" disabled={!online || !form[key] || test.isPending} onClick={() => test.mutate(form[key])}>
                    Test
                  </Button>
                </div>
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
        <Panel title="How it works">
          <p className="text-sm text-muted-foreground">
            Your bot's details are stored privately through the Discord connection, never on this page. New orders, sign-ins and fraud alerts are
            posted to the channels chosen above as they happen. If Discord can't be reached, an alert waits in the queue and is retried up to 5 times.
          </p>
        </Panel>
      </div>
    </AdminPage>
  );
}
