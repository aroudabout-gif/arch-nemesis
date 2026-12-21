import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { LayoutDashboard, LogOut, Menu, ShoppingBag, User } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { useCart } from "@/lib/cart";
import { settingsQuery } from "@/lib/queries";
import { logAuthEvent } from "@/lib/security.functions";

const NAV = [
  { to: "/products", label: "Store" },
  { to: "/about", label: "About" },
  { to: "/faq", label: "FAQ" },
  { to: "/contact", label: "Contact" },
] as const;

export function Wordmark() {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="ARCH NEMESIS home">
      <span className="grid size-8 place-items-center rounded-md bg-primary font-display text-sm font-extrabold text-primary-foreground glow-red">
        AN
      </span>
      <span className="font-display text-base font-extrabold tracking-[0.18em]">
        ARCH <span className="text-primary">NEMESIS</span>
      </span>
    </Link>
  );
}

function AccountControl() {
  const { user, loading, isStaff } = useAuth();
  const navigate = useNavigate();
  const logEvent = useServerFn(logAuthEvent);
  if (loading) return <div className="size-9" />;
  if (!user)
    return (
      <Button asChild size="sm">
        <Link to="/auth">Sign in</Link>
      </Button>
    );
  const signOut = async () => {
    if (user.email) await logEvent({ data: { type: "logout", email: user.email } }).catch(() => undefined);
    await supabase.auth.signOut();
    await navigate({ to: "/" });
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" aria-label="Account menu">
          <User />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem asChild>
          <Link to="/account">
            <User /> My account
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/support">
            <ShoppingBag /> Support tickets
          </Link>
        </DropdownMenuItem>
        {isStaff && (
          <DropdownMenuItem asChild>
            <Link to="/admin">
              <LayoutDashboard /> Admin dashboard
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()}>
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function StoreLayout({ children }: { children: ReactNode }) {
  const { data: settings } = useQuery(settingsQuery);
  const lines = useCart();
  const count = lines.reduce((n, l) => n + l.quantity, 0);
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-screen flex-col bg-background">
      {settings?.announcement_enabled && settings.announcement && (
        <div className="bg-primary px-4 py-2 text-center text-xs font-semibold text-primary-foreground">
          {settings.announcement}
        </div>
      )}
      {settings?.maintenance_mode && (
        <div className="bg-warning px-4 py-2 text-center text-xs font-semibold text-background">
          The store is in maintenance mode. Checkout is paused.
        </div>
      )}
      <header className="sticky top-0 z-40 border-b glass-panel">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Wordmark />
          <nav className="hidden items-center gap-7 md:flex">
            {NAV.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                activeProps={{ className: "text-foreground" }}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="icon" className="relative" aria-label={`Cart, ${count} items`}>
              <Link to="/cart">
                <ShoppingBag />
                {count > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                    {count}
                  </span>
                )}
              </Link>
            </Button>
            <AccountControl />
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" className="md:hidden" aria-label="Open menu">
                  <Menu />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-64">
                <SheetTitle className="font-display">Menu</SheetTitle>
                <div className="mt-6 flex flex-col gap-1 px-4">
                  {NAV.map((n) => (
                    <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="rounded-md py-3 text-base">
                      {n.label}
                    </Link>
                  ))}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-3">
          <div>
            <Wordmark />
            <p className="mt-4 max-w-xs text-sm text-muted-foreground">
              Premium digital goods. Payment verified before anything is released.
            </p>
          </div>
          <div className="flex flex-col gap-2 text-sm">
            <span className="font-semibold">Store</span>
            <Link to="/products" className="text-muted-foreground hover:text-foreground">All products</Link>
            <Link to="/faq" className="text-muted-foreground hover:text-foreground">FAQ</Link>
            <Link to="/support" className="text-muted-foreground hover:text-foreground">Support centre</Link>
            <Link to="/contact" className="text-muted-foreground hover:text-foreground">Contact</Link>
          </div>
          <div className="flex flex-col gap-2 text-sm">
            <span className="font-semibold">Legal</span>
            <Link to="/terms" className="text-muted-foreground hover:text-foreground">Terms of service</Link>
            <Link to="/privacy" className="text-muted-foreground hover:text-foreground">Privacy policy</Link>
            <Link to="/refunds" className="text-muted-foreground hover:text-foreground">Refund policy</Link>
          </div>
        </div>
        <div className="border-t py-5 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} {settings?.store_name ?? "ARCH NEMESIS"}
        </div>
      </footer>
    </div>
  );
}

export function PageHeading({ title, lead }: { title: string; lead?: string }) {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-8 pt-14">
      <h1 className="text-4xl font-extrabold sm:text-5xl">{title}</h1>
      {lead && <p className="mt-3 max-w-2xl text-muted-foreground">{lead}</p>}
    </div>
  );
}
