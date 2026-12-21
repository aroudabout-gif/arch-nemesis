import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { AdminPage } from "@/components/admin/shared";
import { EmptyPanel } from "@/components/store/product-card";
import { StatusBadge } from "@/components/store/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/tickets")({ component: Tickets });

function Tickets() {
  const tickets = useQuery({
    queryKey: ["admin-tickets"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("support_tickets")
        .select("id, ticket_number, subject, status, priority, category, assigned_to, updated_at")
        .order("updated_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
  return (
    <AdminPage title="Tickets" lead="Open a ticket to reply, change its status or priority, or assign it to yourself.">
      {tickets.isLoading ? (
        <Skeleton className="h-48" />
      ) : (tickets.data ?? []).length === 0 ? (
        <EmptyPanel title="No tickets" body="Customer tickets appear here." />
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {(tickets.data ?? []).map((t) => (
            <li key={t.id}>
              <Link to="/support/$id" params={{ id: t.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 hover:bg-accent/40">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{t.subject}</p>
                  <p className="text-xs text-muted-foreground">
                    {t.ticket_number} · {t.category} · {t.assigned_to ? "assigned" : "unassigned"} · {formatDate(t.updated_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge value={t.priority} />
                  <StatusBadge value={t.status} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AdminPage>
  );
}
