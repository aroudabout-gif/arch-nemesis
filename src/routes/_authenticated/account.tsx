import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { PageHeading, StoreLayout } from "@/components/store/layout";
import { EmptyPanel } from "@/components/store/product-card";
import { pageHead } from "@/components/store/prose-page";
import { StatusBadge } from "@/components/store/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, formatMoney } from "@/lib/format";
import { getDownloadUrl } from "@/lib/orders.functions";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({ meta: [...pageHead("My account", "Your ARCH NEMESIS orders, downloads and profile.").meta, { name: "robots", content: "noindex" }] }),
  component: Account,
});

function Orders({ userId }: { userId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["my-orders", userId],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("orders")
        .select("id, order_number, status, total_cents, currency, created_at, order_items(product_name, quantity), payments(status, provider)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return rows;
    },
  });
  if (isLoading) return <Skeleton className="h-40 w-full" />;
  if (!data || data.length === 0)
    return (
      <EmptyPanel title="No orders yet" body="Your purchases will be listed here with their payment status.">
        <Button asChild>
          <Link to="/products">Browse the store</Link>
        </Button>
      </EmptyPanel>
    );
  return (
    <ul className="space-y-3">
      {data.map((o) => (
        <li key={o.id} className="rounded-xl border bg-card p-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="min-w-0">
              <p className="font-display font-bold">{o.order_number}</p>
              <p className="text-xs text-muted-foreground">{formatDate(o.created_at)}</p>
            </div>
            <div className="text-right">
              <p className="font-semibold tabular-nums">{formatMoney(o.total_cents, o.currency)}</p>
              <StatusBadge value={o.status} />
            </div>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            {o.order_items.map((i) => `${i.product_name} × ${i.quantity}`).join(", ")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Payment: {o.payments[0] ? `${o.payments[0].status.replace(/_/g, " ")} via ${o.payments[0].provider}` : "not started"}
          </p>
        </li>
      ))}
    </ul>
  );
}

function Downloads({ userId }: { userId: string }) {
  const download = useServerFn(getDownloadUrl);
  const { data, isLoading } = useQuery({
    queryKey: ["my-deliveries", userId],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("digital_deliveries")
        .select("id, delivery_method, license_key, file_path, instructions, delivered_at, order_items(product_name)")
        .eq("user_id", userId)
        .eq("status", "delivered")
        .order("delivered_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return rows;
    },
  });
  const open = useMutation({
    mutationFn: (deliveryId: string) => download({ data: { deliveryId } }),
    onSuccess: (res) => {
      if (res.url) window.location.assign(res.url);
      else toast.error("That download isn't available. Open a support ticket if this is unexpected.");
    },
    onError: () => toast.error("Couldn't prepare the download. Try again."),
  });
  if (isLoading) return <Skeleton className="h-40 w-full" />;
  if (!data || data.length === 0)
    return <EmptyPanel title="Nothing delivered yet" body="Files, license keys and instructions appear here once payment is verified." />;
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.id} className="rounded-xl border bg-card p-4">
          <p className="font-semibold">{d.order_items?.product_name ?? "Product"}</p>
          {d.license_key && <code className="mt-2 block break-all rounded-md bg-muted px-3 py-2 text-sm">{d.license_key}</code>}
          {d.instructions && <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{d.instructions}</p>}
          {d.file_path && (
            <Button size="sm" className="mt-3" disabled={open.isPending} onClick={() => open.mutate(d.id)}>
              <Download /> Download
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

function Profile({ userId, email }: { userId: string; email: string }) {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["my-profile", userId],
    queryFn: async () => {
      const { data: row, error } = await supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle();
      if (error) throw error;
      return row;
    },
  });
  const [name, setName] = useState("");
  useEffect(() => {
    if (data) setName(data.display_name);
  }, [data]);
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("profiles").update({ display_name: name.trim() }).eq("id", userId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Profile saved");
      void qc.invalidateQueries({ queryKey: ["my-profile", userId] });
    },
    onError: () => toast.error("Couldn't save your profile"),
  });
  return (
    <form
      className="max-w-md space-y-4 rounded-xl border bg-card p-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim().length < 2) {
              toast.error("Enter a display name of at least 2 characters");
              return;
            }
        save.mutate();
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="acc-email">Email</Label>
        <Input id="acc-email" value={email} disabled />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="acc-name">Display name</Label>
        <Input id="acc-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
      </div>
      <Button type="submit" disabled={save.isPending}>Save profile</Button>
    </form>
  );
}

function Account() {
  const { user } = useAuth();
  if (!user) return <StoreLayout><div className="mx-auto max-w-4xl px-4 py-20"><Skeleton className="h-40 w-full" /></div></StoreLayout>;
  return (
    <StoreLayout>
      <PageHeading title="My account" lead={user.email ?? ""} />
      <div className="mx-auto max-w-4xl px-4 pb-24">
        <Tabs defaultValue="orders">
          <TabsList>
            <TabsTrigger value="orders">Orders</TabsTrigger>
            <TabsTrigger value="downloads">Downloads</TabsTrigger>
            <TabsTrigger value="profile">Profile</TabsTrigger>
          </TabsList>
          <TabsContent value="orders" className="mt-6"><Orders userId={user.id} /></TabsContent>
          <TabsContent value="downloads" className="mt-6"><Downloads userId={user.id} /></TabsContent>
          <TabsContent value="profile" className="mt-6"><Profile userId={user.id} email={user.email ?? ""} /></TabsContent>
        </Tabs>
      </div>
    </StoreLayout>
  );
}
