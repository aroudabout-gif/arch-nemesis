import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { StoreLayout } from "@/components/store/layout";
import { EmptyPanel } from "@/components/store/product-card";
import { pageHead } from "@/components/store/prose-page";
import { StatusBadge } from "@/components/store/status-badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const STATUSES = ["open", "pending", "resolved", "closed"] as const;
const PRIORITIES = ["low", "normal", "high", "urgent"] as const;

export const Route = createFileRoute("/_authenticated/support/$id")({
  head: () => ({ meta: [...pageHead("Ticket", "An ARCH NEMESIS support ticket.").meta, { name: "robots", content: "noindex" }] }),
  component: Ticket,
});

function Ticket() {
  const { id } = Route.useParams();
  const { user, isStaff } = useAuth();
  const qc = useQueryClient();
  const [body, setBody] = useState("");
  const key = ["ticket", id];
  const { data, isLoading } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data: ticket, error } = await supabase
        .from("support_tickets")
        .select("id, ticket_number, subject, status, priority, category, assigned_to, created_at, support_messages(id, body, is_staff_reply, author_id, created_at)")
        .eq("id", id)
        .order("created_at", { referencedTable: "support_messages" })
        .maybeSingle();
      if (error) throw error;
      return ticket;
    },
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: key });
    void qc.invalidateQueries({ queryKey: ["my-tickets"] });
    void qc.invalidateQueries({ queryKey: ["admin-tickets"] });
  };
  const reply = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("support_messages").insert({ ticket_id: id, body: body.trim(), is_staff_reply: isStaff });
      if (error) throw error;
      if (isStaff) await supabase.from("support_tickets").update({ status: "pending" }).eq("id", id).eq("status", "open");
    },
    onSuccess: () => {
      setBody("");
      refresh();
    },
    onError: () => toast.error("Your reply wasn't sent. Try again."),
  });
  const update = useMutation({
    mutationFn: async (patch: { status?: string; priority?: string; assigned_to?: string | null }) => {
      const { error } = await supabase.from("support_tickets").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error("Couldn't update the ticket"),
  });

  return (
    <StoreLayout>
      <div className="mx-auto max-w-3xl px-4 py-10">
        <Link to={isStaff ? "/admin/tickets" : "/support"} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-4" /> Tickets
        </Link>
        {isLoading ? (
          <Skeleton className="mt-6 h-64 w-full" />
        ) : !data ? (
          <div className="mt-6"><EmptyPanel title="Ticket not found" body="This ticket doesn't exist or isn't yours." /></div>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
              <div className="min-w-0">
                <h1 className="text-2xl font-extrabold">{data.subject}</h1>
                <p className="mt-1 text-sm text-muted-foreground">{data.ticket_number} · {data.category} · opened {formatDate(data.created_at)}</p>
              </div>
              <StatusBadge value={data.status} />
            </div>
            {isStaff && (
              <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4">
                <Select value={data.status} onValueChange={(v) => update.mutate({ status: v })}>
                  <SelectTrigger className="w-36" aria-label="Status"><SelectValue /></SelectTrigger>
                  <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={data.priority} onValueChange={(v) => update.mutate({ priority: v })}>
                  <SelectTrigger className="w-36" aria-label="Priority"><SelectValue /></SelectTrigger>
                  <SelectContent>{PRIORITIES.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent>
                </Select>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => update.mutate({ assigned_to: data.assigned_to === user?.id ? null : (user?.id ?? null) })}
                >
                  {data.assigned_to === user?.id ? "Unassign me" : data.assigned_to ? "Reassign to me" : "Assign to me"}
                </Button>
              </div>
            )}
            <ul className="mt-6 space-y-3">
              {data.support_messages.map((m) => (
                <li
                  key={m.id}
                  className={cn("max-w-[85%] rounded-xl border p-4", m.is_staff_reply ? "border-primary/40 bg-accent" : "ml-auto bg-card")}
                >
                  <p className="text-xs font-semibold text-muted-foreground">
                    {m.is_staff_reply ? "ARCH NEMESIS support" : m.author_id === user?.id ? "You" : "Customer"} · {formatDate(m.created_at)}
                  </p>
                  <p className="mt-1.5 whitespace-pre-line text-sm">{m.body}</p>
                </li>
              ))}
            </ul>
            {data.status === "closed" ? (
              <p className="mt-6 text-sm text-muted-foreground">This ticket is closed.</p>
            ) : (
              <form
                className="mt-6 space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (body.trim().length < 1) return;
                  reply.mutate();
                }}
              >
                <Textarea rows={4} value={body} maxLength={5000} onChange={(e) => setBody(e.target.value)} placeholder="Write a reply" aria-label="Reply" />
                <Button type="submit" disabled={reply.isPending || body.trim().length === 0}>Send reply</Button>
              </form>
            )}
          </>
        )}
      </div>
    </StoreLayout>
  );
}
