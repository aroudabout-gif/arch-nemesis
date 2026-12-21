import type { ReactNode } from "react";

import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export function AdminPage({ title, lead, actions, children }: { title: string; lead?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-3xl font-extrabold">{title}</h1>
          {lead && <p className="mt-1 text-sm text-muted-foreground">{lead}</p>}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}

/** Records a staff action in the admin activity log. Failure never blocks the action itself. */
export async function logAdmin(action: string, targetType: string, targetId: string, metadata: Record<string, Json> = {}) {
  const { data } = await supabase.auth.getSession();
  const actor = data.session?.user.id;
  if (!actor) return;
  await supabase.from("admin_activity").insert({ actor_id: actor, action, target_type: targetType, target_id: targetId, metadata });
}

export function Panel({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border bg-card p-5 ${className ?? ""}`}>
      {title && <h2 className="mb-4 text-lg font-bold">{title}</h2>}
      {children}
    </section>
  );
}
