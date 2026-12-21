import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";

import { AdminPage, logAdmin } from "@/components/admin/shared";
import { EmptyPanel } from "@/components/store/product-card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth, type AppRole } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/customers")({ component: Customers });

const ROLES: AppRole[] = ["owner", "administrator", "moderator", "support", "customer"];
const RANK: Record<AppRole, number> = { owner: 0, administrator: 1, moderator: 2, support: 3, customer: 4 };

function Customers() {
  const { user, isAdmin, isOwner } = useAuth();
  const qc = useQueryClient();
  const people = useQuery({
    queryKey: ["admin-customers"],
    queryFn: async () => {
      const [profiles, roles] = await Promise.all([
        supabase.from("profiles").select("id, display_name, created_at").order("created_at", { ascending: false }).limit(500),
        supabase.from("user_roles").select("user_id, role").limit(2000),
      ]);
      if (profiles.error) throw profiles.error;
      if (roles.error) throw roles.error;
      return profiles.data.map((p) => {
        const mine = roles.data.filter((r) => r.user_id === p.id).map((r) => r.role);
        const top = mine.sort((a, b) => RANK[a] - RANK[b])[0] ?? "customer";
        return { ...p, role: top };
      });
    },
  });
  const setRole = useMutation({
    mutationFn: async (c: { id: string; role: AppRole }) => {
      const del = await supabase.from("user_roles").delete().eq("user_id", c.id);
      if (del.error) throw del.error;
      const ins = await supabase.from("user_roles").insert({ user_id: c.id, role: c.role });
      if (ins.error) throw ins.error;
      await logAdmin("role.changed", "account", c.id, { role: c.role });
    },
    onSuccess: () => {
      toast.success("Role updated");
      void qc.invalidateQueries({ queryKey: ["admin-customers"] });
    },
    onError: () => toast.error("The role couldn't be changed. Only the owner can grant or remove the owner role."),
  });
  return (
    <AdminPage title="Customers" lead="Accounts and their roles. Account IDs are what the Discord bot uses to look someone up.">
      {people.isLoading ? (
        <Skeleton className="h-48" />
      ) : (people.data ?? []).length === 0 ? (
        <EmptyPanel title="No accounts yet" body="Accounts appear here when people register." />
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {(people.data ?? []).map((p) => {
            const locked = !isAdmin || p.id === user?.id || (p.role === "owner" && !isOwner);
            return (
              <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 p-4">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{p.display_name || "Unnamed"}{p.id === user?.id && " (you)"}</p>
                  <p className="truncate font-mono text-xs text-muted-foreground">{p.id}</p>
                  <p className="text-xs text-muted-foreground">Joined {formatDate(p.created_at)}</p>
                </div>
                <Select value={p.role} disabled={locked} onValueChange={(v) => setRole.mutate({ id: p.id, role: v as AppRole })}>
                  <SelectTrigger className="w-40 capitalize" aria-label={`Role of ${p.display_name}`}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ROLES.filter((r) => r !== "owner" || isOwner).map((r) => <SelectItem key={r} value={r} className="capitalize">{r}</SelectItem>)}
                  </SelectContent>
                </Select>
              </li>
            );
          })}
        </ul>
      )}
    </AdminPage>
  );
}
