import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useState } from "react";

import { PageHeading, StoreLayout } from "@/components/store/layout";
import { EmptyPanel } from "@/components/store/product-card";
import { pageHead } from "@/components/store/prose-page";
import { Button } from "@/components/ui/button";
import { cart, useCart } from "@/lib/cart";
import { formatMoney, orderTotalCents } from "@/lib/format";
import { createOrder } from "@/lib/orders.functions";
import { settingsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/checkout")({
  head: () => ({ meta: [...pageHead("Checkout", "Place your ARCH NEMESIS order.").meta, { name: "robots", content: "noindex" }] }),
  component: Checkout,
});

function Checkout() {
  const lines = useCart();
  const { data: settings } = useQuery(settingsQuery);
  const place = useServerFn(createOrder);
  const [placed, setPlaced] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: () => place({ data: { items: lines.map((l) => ({ productId: l.productId, quantity: l.quantity })) } }),
    onSuccess: (res) => {
      if (!res.ok) return setError(res.error);
      cart.clear();
      setPlaced(res.orderNumber);
    },
    onError: () => setError("We couldn't place your order. Nothing was charged — try again."),
  });
  const total = orderTotalCents(lines.map((l) => ({ unitPriceCents: l.priceCents, quantity: l.quantity })));
  const currency = lines[0]?.currency ?? "USD";

  if (placed)
    return (
      <StoreLayout>
        <div className="mx-auto max-w-lg px-4 py-24 text-center">
          <CheckCircle2 className="mx-auto size-12 text-success" />
          <h1 className="mt-5 text-3xl font-extrabold">Order {placed} created</h1>
          <p className="mt-3 text-muted-foreground">
            Your order is saved as <strong className="text-foreground">pending</strong>. Online payment isn't switched on for this store
            yet, so nothing was charged and nothing is released until payment is confirmed.
          </p>
          <Button asChild className="mt-8">
            <Link to="/account">View my orders</Link>
          </Button>
        </div>
      </StoreLayout>
    );

  return (
    <StoreLayout>
      <PageHeading title="Checkout" />
      <div className="mx-auto max-w-2xl px-4 pb-24">
        {lines.length === 0 ? (
          <EmptyPanel title="Nothing to check out" body="Your cart is empty.">
            <Button asChild>
              <Link to="/products">Browse the store</Link>
            </Button>
          </EmptyPanel>
        ) : (
          <div className="rounded-xl border bg-card p-6">
            <ul className="space-y-3">
              {lines.map((l) => (
                <li key={l.productId} className="grid grid-cols-[minmax(0,1fr)_auto] gap-4 text-sm">
                  <span className="truncate">
                    {l.name} <span className="text-muted-foreground">× {l.quantity}</span>
                  </span>
                  <span className="tabular-nums">{formatMoney(l.priceCents * l.quantity, l.currency)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex items-center justify-between border-t pt-5">
              <span className="font-semibold">Total</span>
              <span className="font-display text-2xl font-bold text-primary">{formatMoney(total, currency)}</span>
            </div>
            {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
            <Button
              size="lg"
              className="mt-6 w-full glow-red"
              disabled={mutation.isPending || settings?.maintenance_mode === true}
              onClick={() => {
                setError(null);
                mutation.mutate();
              }}
            >
              {mutation.isPending && <Loader2 className="animate-spin" />}
              {settings?.maintenance_mode ? "Checkout is paused" : "Place order"}
            </Button>
            <p className="mt-3 text-center text-xs text-muted-foreground">Prices are confirmed by the server when the order is placed.</p>
          </div>
        )}
      </div>
    </StoreLayout>
  );
}
