import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { Bot, CreditCard, LayoutDashboard, LifeBuoy, Package, Settings, ShieldAlert, ShoppingCart, Store, Users } from "lucide-react";

import { Wordmark } from "@/components/store/layout";
import { pageHead } from "@/components/store/prose-page";
import { supabase } from "@/integrations/supabase/client";

const STAFF = ["owner", "administrator", "moderator", "support"];

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [...pageHead("Admin", "ARCH NEMESIS administration.").meta, { name: "robots", content: "noindex" }] }),
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", context.userId);
    if (!(data ?? []).some((r) => STAFF.includes(r.role))) throw redirect({ to: "/account" });
  },
  component: AdminLayout,
});

const NAV = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/admin/products", label: "Products", icon: Package, exact: false },
  { to: "/admin/orders", label: "Orders", icon: ShoppingCart, exact: false },
  { to: "/admin/customers", label: "Customers", icon: Users, exact: false },
  { to: "/admin/tickets", label: "Tickets", icon: LifeBuoy, exact: false },
  { to: "/admin/security", label: "Security", icon: ShieldAlert, exact: false },
  { to: "/admin/bot", label: "Discord bot", icon: Bot, exact: false },
  { to: "/admin/payments", label: "Payments", icon: CreditCard, exact: false },
  { to: "/admin/settings", label: "Settings", icon: Settings, exact: false },
] as const;

function AdminLayout() {
  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="border-b bg-sidebar lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
        <div className="flex h-16 items-center justify-between px-4">
          <Wordmark />
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.exact }}
              className="flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
              activeProps={{ className: "bg-sidebar-accent text-foreground" }}
            >
              <n.icon className="size-4" /> {n.label}
            </Link>
          ))}
          <Link to="/" className="flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground hover:text-foreground lg:mt-4">
            <Store className="size-4" /> View store
          </Link>
        </nav>
      </aside>
      <div className="min-w-0">
        <Outlet />
      </div>
    </div>
  );
}
