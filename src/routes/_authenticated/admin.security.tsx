import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";

import { AdminPage, logAdmin, Panel } from "@/components/admin/shared";
import { StatusBadge } from "@/components/store/status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/security")({ component: Security });

function Security() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const alerts = useQuery({
    queryKey: ["admin-alerts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("fraud_alerts").select("*").order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return data;
    },
  });
  const logs = useQuery({
    queryKey: ["admin-audit"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("id, event_type, result, ip_address, user_agent, actor_id, created_at")
        .order("created_at", { ascending: false })
        .limit(60);
      if (error) throw error;
      return data;
    },
  });
  const act = useMutation({
    mutationFn: async (a: { id: string; status: "investigating" | "resolved" }) => {
      const { error } = await supabase
        .from("fraud_alerts")
        .update({ status: a.status, handled_by: user?.id ?? null, handled_at: new Date().toISOString() })
        .eq("id", a.id);
      if (error) throw error;
      await logAdmin(`alert.${a.status}`, "fraud_alert", a.id);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-alerts"] });
      void qc.invalidateQueries({ queryKey: ["admin-stats"] });
    },
    onError: () => toast.error("The alert couldn't be updated"),
  });
  return (
    <AdminPage title="Security" lead="Alerts are prompts to investigate. Nothing here suspends or bans an account automatically.">
      <div className="space-y-6">
        <Panel title="Fraud alerts">
          {alerts.isLoading ? (
            <Skeleton className="h-32" />
          ) : (alerts.data ?? []).length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No alerts have been raised.</p>
          ) : (
            <ul className="space-y-3">
              {(alerts.data ?? []).map((a) => (
                <li key={a.id} className="rounded-lg border p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge value={a.severity} />
                    <StatusBadge value={a.status} />
                    <span className="text-xs text-muted-foreground">{formatDate(a.created_at)}</span>
                  </div>
                  <p className="mt-2 font-semibold">{a.reason}</p>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">Alert {a.id}{a.user_id ? ` · account ${a.user_id}` : ""}</p>
                  {a.recommended_steps && <p className="mt-2 text-sm text-muted-foreground">{a.recommended_steps}</p>}
                  {a.status !== "resolved" && (
                    <div className="mt-3 flex gap-2">
                      {a.status === "open" && (
                        <Button size="sm" variant="outline" onClick={() => act.mutate({ id: a.id, status: "investigating" })}>Mark investigating</Button>
                      )}
                      <Button size="sm" onClick={() => act.mutate({ id: a.id, status: "resolved" })}>Mark resolved</Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Sign-in and activity log">
          {logs.isLoading ? (
            <Skeleton className="h-32" />
          ) : (logs.data ?? []).length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Nothing logged yet.</p>
          ) : (
            <ul className="divide-y text-sm">
              {(logs.data ?? []).map((l) => (
                <li key={l.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate capitalize">{l.event_type.replace(/[._]/g, " ")}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {formatDate(l.created_at)} · {l.ip_address ?? "no address"} · {l.user_agent?.slice(0, 60) ?? "unknown device"}
                    </p>
                  </div>
                  <StatusBadge value={l.result} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </AdminPage>
  );
}
