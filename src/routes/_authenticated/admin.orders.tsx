import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { AdminPage, logAdmin } from "@/components/admin/shared";
import { EmptyPanel } from "@/components/store/product-card";
import { StatusBadge } from "@/components/store/status-badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, formatMoney } from "@/lib/format";

const STATUSES = ["pending", "paid", "completed", "failed", "refunded", "cancelled"] as const;

export const Route = createFileRoute("/_authenticated/admin/orders")({
  validateSearch: (s: Record<string, unknown>): { q?: string; status?: string } => {
    const q = s["q"];
    const status = s["status"];
    return {
      ...(typeof q === "string" && q ? { q: q.slice(0, 80) } : {}),
      ...(typeof status === "string" && status ? { status } : {}),
    };
  },
  component: OrdersAdmin,
});

function OrdersAdmin() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const [text, setText] = useState(search.q ?? "");
  const q = search.q ?? "";
  const status = search.status ?? "all";
  const orders = useQuery({
    queryKey: ["admin-orders", q, status],
    queryFn: async () => {
      let query = supabase
        .from("orders")
        .select("id, order_number, user_id, customer_email, status, total_cents, currency, created_at, order_items(product_name, quantity), payments(status, provider, transaction_ref)")
        .order("created_at", { ascending: false })
        .order("id")
        .limit(100);
      if (status !== "all") query = query.eq("status", status);
      const clean = q.replace(/[%_,()]/g, "");
      if (clean) query = query.or(`order_number.ilike.%${clean}%,customer_email.ilike.%${clean}%`);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
  const update = useMutation({
    mutationFn: async (o: { id: string; number: string; status: string }) => {
      const { error } = await supabase.from("orders").update({ status: o.status }).eq("id", o.id);
      if (error) throw error;
      await logAdmin("order.status_changed", "order", o.id, { order_number: o.number, status: o.status });
    },
    onSuccess: () => {
      toast.success("Order updated");
      void qc.invalidateQueries({ queryKey: ["admin-orders"] });
      void qc.invalidateQueries({ queryKey: ["admin-stats"] });
    },
    onError: () => toast.error("The order couldn't be updated"),
  });

  return (
    <AdminPage title="Orders" lead="Every order with its payment state and transaction reference.">
      <form
        className="mb-5 flex flex-wrap gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void navigate({ to: ".", search: (prev) => ({ ...(prev.status ? { status: prev.status } : {}), ...(text ? { q: text } : {}) }) });
        }}
      >
        <Input className="max-w-xs" value={text} placeholder="Order number or email, then Enter" aria-label="Search orders" onChange={(e) => setText(e.target.value)} />
        <Select
          value={status}
          onValueChange={(v) => void navigate({ to: ".", search: (prev) => ({ ...(prev.q ? { q: prev.q } : {}), ...(v !== "all" ? { status: v } : {}) }) })}
        >
          <SelectTrigger className="w-40" aria-label="Filter by status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
          </SelectContent>
        </Select>
      </form>
      {orders.isLoading ? (
        <Skeleton className="h-48" />
      ) : (orders.data ?? []).length === 0 ? (
        <EmptyPanel title="No orders found" body={q || status !== "all" ? "Nothing matches this search." : "Orders appear here as soon as customers check out."} />
      ) : (
        <ul className="space-y-3">
          {(orders.data ?? []).map((o) => (
            <li key={o.id} className="rounded-xl border bg-card p-4">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
                <div className="min-w-0">
                  <p className="font-display font-bold">{o.order_number}</p>
                  <p className="truncate text-sm text-muted-foreground">{o.customer_email || o.user_id}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(o.created_at)}</p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <p className="font-semibold tabular-nums">{formatMoney(o.total_cents, o.currency)}</p>
                  <Select value={o.status} onValueChange={(v) => update.mutate({ id: o.id, number: o.order_number, status: v })}>
                    <SelectTrigger className="h-8 w-36" aria-label={`Status of ${o.order_number}`}><SelectValue /></SelectTrigger>
                    <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <p className="mt-3 text-sm">{o.order_items.map((i) => `${i.product_name} × ${i.quantity}`).join(", ")}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {o.payments.length === 0 ? (
                  <span>No payment recorded</span>
                ) : (
                  o.payments.map((p, i) => (
                    <span key={i} className="inline-flex items-center gap-2">
                      <StatusBadge value={p.status} /> {p.provider} · ref {p.transaction_ref ?? "—"}
                    </span>
                  ))
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </AdminPage>
  );
}
