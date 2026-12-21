import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { AdminPage, Panel } from "@/components/admin/shared";
import { StatusBadge } from "@/components/store/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, formatMoney } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/")({ component: Dashboard });

interface Stats {
  revenue_cents: number;
  total_orders: number;
  pending_orders: number;
  completed_orders: number;
  failed_payments: number;
  total_customers: number;
  total_products: number;
  open_alerts: number;
  revenue_by_day: { day: string; cents: number }[];
}

function Dashboard() {
  const stats = useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_dashboard_stats");
      if (error) throw error;
      return data as unknown as Stats;
    },
  });
  const settings = useQuery({
    queryKey: ["admin-currency"],
    queryFn: async () => (await supabase.from("store_settings").select("default_currency").maybeSingle()).data,
  });
  const activity = useQuery({
    queryKey: ["admin-recent-activity"],
    queryFn: async () => {
      const { data, error } = await supabase.from("audit_logs").select("id, event_type, result, created_at").order("created_at", { ascending: false }).limit(12);
      if (error) throw error;
      return data;
    },
  });
  const currency = settings.data?.default_currency ?? "USD";
  const s = stats.data;
  const tiles = s
    ? [
        { label: "Total revenue", value: formatMoney(s.revenue_cents, currency) },
        { label: "Total orders", value: String(s.total_orders) },
        { label: "Pending orders", value: String(s.pending_orders) },
        { label: "Completed orders", value: String(s.completed_orders) },
        { label: "Failed payments", value: String(s.failed_payments) },
        { label: "Customers", value: String(s.total_customers) },
        { label: "Products", value: String(s.total_products) },
        { label: "Open alerts", value: String(s.open_alerts) },
      ]
    : [];
  return (
    <AdminPage title="Dashboard" lead="Live figures from the store database.">
      {stats.isError ? (
        <Panel><p className="text-sm text-destructive">The figures couldn't be loaded. Reload the page to try again.</p></Panel>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {s
            ? tiles.map((t) => (
                <div key={t.label} className="rounded-xl border bg-card p-4">
                  <p className="text-xs text-muted-foreground">{t.label}</p>
                  <p className="mt-2 font-display text-2xl font-bold tabular-nums">{t.value}</p>
                </div>
              ))
            : Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-[5.5rem]" />)}
        </div>
      )}
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel title="Revenue, last 30 days">
          {s && s.revenue_cents === 0 ? (
            <p className="py-16 text-center text-sm text-muted-foreground">No verified payments yet. Revenue appears here once payments are confirmed.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={(s?.revenue_by_day ?? []).map((d) => ({ day: d.day.slice(5), value: d.cents / 100 }))}>
                  <defs>
                    <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="day" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} minTickGap={24} />
                  <YAxis stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} width={44} />
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} />
                  <Area type="monotone" dataKey="value" stroke="var(--primary)" strokeWidth={2} fill="url(#rev)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
        <Panel title="Recent activity">
          {activity.isLoading ? (
            <Skeleton className="h-40" />
          ) : (activity.data ?? []).length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No activity recorded yet.</p>
          ) : (
            <ul className="space-y-3">
              {(activity.data ?? []).map((a) => (
                <li key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm">
                  <div className="min-w-0">
                    <p className="truncate capitalize">{a.event_type.replace(/[._]/g, " ")}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(a.created_at)}</p>
                  </div>
                  <StatusBadge value={a.result} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </AdminPage>
  );
}
