import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeading, StoreLayout } from "@/components/store/layout";
import { EmptyPanel } from "@/components/store/product-card";
import { pageHead } from "@/components/store/prose-page";
import { StatusBadge } from "@/components/store/status-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/format";

export const TICKET_CATEGORIES = ["general", "order", "payment", "delivery", "account", "technical"] as const;
export const TICKET_PRIORITIES = ["low", "normal", "high", "urgent"] as const;

export const Route = createFileRoute("/_authenticated/support/")({
  head: () => ({ meta: [...pageHead("Support centre", "Open and follow ARCH NEMESIS support tickets.").meta, { name: "robots", content: "noindex" }] }),
  component: Support,
});

function NewTicket({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState<string>("general");
  const [priority, setPriority] = useState<string>("normal");
  const [body, setBody] = useState("");
  const create = useMutation({
    mutationFn: async () => {
      const { data: ticket, error } = await supabase
        .from("support_tickets")
        .insert({ subject: subject.trim(), category, priority })
        .select("id")
        .single();
      if (error) throw error;
      const { error: msgError } = await supabase.from("support_messages").insert({ ticket_id: ticket.id, body: body.trim() });
      if (msgError) throw msgError;
    },
    onSuccess: () => {
      toast.success("Ticket opened");
      setOpen(false);
      setSubject("");
      setBody("");
      onCreated();
    },
    onError: () => toast.error("Couldn't open the ticket. Try again."),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Plus /> New ticket</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>New support ticket</DialogTitle></DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (subject.trim().length < 3) {
              toast.error("Give the ticket a subject");
              return;
            }
            if (body.trim().length < 10) {
              toast.error("Describe the problem in at least 10 characters");
              return;
            }
            create.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="t-subject">Subject</Label>
            <Input id="t-subject" value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{TICKET_CATEGORIES.map((c) => <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{TICKET_PRIORITIES.map((c) => <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="t-body">What happened?</Label>
            <Textarea id="t-body" rows={5} value={body} maxLength={5000} onChange={(e) => setBody(e.target.value)} />
          </div>
          <Button type="submit" className="w-full" disabled={create.isPending}>Open ticket</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Support() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["my-tickets", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("support_tickets")
        .select("id, ticket_number, subject, status, priority, category, updated_at")
        .eq("user_id", user?.id ?? "")
        .order("updated_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return rows;
    },
  });
  return (
    <StoreLayout>
      <PageHeading title="Support centre" lead="Open a ticket and follow the conversation here." />
      <div className="mx-auto max-w-4xl px-4 pb-24">
        <div className="mb-6 flex justify-end">
          <NewTicket onCreated={() => void qc.invalidateQueries({ queryKey: ["my-tickets"] })} />
        </div>
        {isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : !data || data.length === 0 ? (
          <EmptyPanel title="No tickets yet" body="When you open a ticket it will appear here with its status and replies." />
        ) : (
          <ul className="divide-y rounded-xl border bg-card">
            {data.map((t) => (
              <li key={t.id}>
                <Link to="/support/$id" params={{ id: t.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 hover:bg-accent/40">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{t.subject}</p>
                    <p className="text-xs text-muted-foreground">{t.ticket_number} · {t.category} · updated {formatDate(t.updated_at)}</p>
                  </div>
                  <StatusBadge value={t.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </StoreLayout>
  );
}
