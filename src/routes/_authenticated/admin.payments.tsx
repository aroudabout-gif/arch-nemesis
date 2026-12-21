import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { AdminPage, Panel } from "@/components/admin/shared";
import { StatusBadge } from "@/components/store/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, formatMoney } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/payments")({ component: Payments });

function Payments() {
  const providers = useQuery({
    queryKey: ["payment-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("payment_settings").select("*");
      if (error) throw error;
      return data;
    },
  });
  const payments = useQuery({
    queryKey: ["admin-payments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payments")
        .select("id, provider, transaction_ref, amount_cents, currency, status, created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });
  return (
    <AdminPage title="Payments" lead="Payment providers and every transaction the store has recorded.">
      <div className="space-y-6">
        <Panel title="Providers">
          {providers.isLoading ? (
            <Skeleton className="h-16" />
          ) : (providers.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No payment provider is connected. Customers can place orders, but they stay pending and nothing is charged or released until a
              provider is connected and confirms payments to the server.
            </p>
          ) : (
            <ul className="divide-y text-sm">
              {(providers.data ?? []).map((p) => (
                <li key={p.provider} className="flex items-center justify-between py-2.5 capitalize">
                  {p.provider} <span className="text-muted-foreground">{p.enabled ? `enabled · ${p.mode}` : "disabled"}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Transactions">
          {payments.isLoading ? (
            <Skeleton className="h-32" />
          ) : (payments.data ?? []).length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No transactions recorded.</p>
          ) : (
            <ul className="divide-y text-sm">
              {(payments.data ?? []).map((p) => (
                <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate">{p.provider} · ref {p.transaction_ref ?? "—"}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(p.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="tabular-nums">{formatMoney(p.amount_cents, p.currency)}</span>
                    <StatusBadge value={p.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </AdminPage>
  );
}
