import { createFileRoute, Link } from "@tanstack/react-router";
import { Minus, Plus, Trash2 } from "lucide-react";

import { PageHeading, StoreLayout } from "@/components/store/layout";
import { EmptyPanel } from "@/components/store/product-card";
import { Button } from "@/components/ui/button";
import { cart, useCart } from "@/lib/cart";
import { formatMoney, orderTotalCents } from "@/lib/format";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "Cart — ARCH NEMESIS" },
      { name: "description", content: "Review the products in your ARCH NEMESIS cart before checkout." },
      { property: "og:title", content: "Cart — ARCH NEMESIS" },
      { property: "og:description", content: "Review your cart before checkout." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const lines = useCart();
  const total = orderTotalCents(lines.map((l) => ({ unitPriceCents: l.priceCents, quantity: l.quantity })));
  const currency = lines[0]?.currency ?? "USD";
  return (
    <StoreLayout>
      <PageHeading title="Cart" />
      <div className="mx-auto max-w-4xl px-4 pb-20">
        {lines.length === 0 ? (
          <EmptyPanel title="Your cart is empty" body="Add something from the store and it will show up here.">
            <Button asChild>
              <Link to="/products">Browse the store</Link>
            </Button>
          </EmptyPanel>
        ) : (
          <>
            <ul className="divide-y rounded-xl border bg-card">
              {lines.map((l) => (
                <li key={l.productId} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 p-4">
                  <div className="min-w-0">
                    <Link to="/products/$slug" params={{ slug: l.slug }} className="block truncate font-semibold hover:text-primary">
                      {l.name}
                    </Link>
                    <p className="text-sm text-muted-foreground">{formatMoney(l.priceCents, l.currency)} each</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="icon-sm" aria-label={`Decrease ${l.name}`} onClick={() => cart.setQuantity(l.productId, l.quantity - 1)}>
                      <Minus />
                    </Button>
                    <span className="w-6 text-center text-sm font-semibold tabular-nums">{l.quantity}</span>
                    <Button variant="outline" size="icon-sm" aria-label={`Increase ${l.name}`} onClick={() => cart.setQuantity(l.productId, l.quantity + 1)}>
                      <Plus />
                    </Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Remove ${l.name}`} onClick={() => cart.remove(l.productId)}>
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-col items-end gap-4">
              <p className="text-lg">
                Total <span className="ml-3 font-display text-2xl font-bold text-primary">{formatMoney(total, currency)}</span>
              </p>
              <Button asChild size="lg" className="glow-red">
                <Link to="/checkout">Checkout</Link>
              </Button>
            </div>
          </>
        )}
      </div>
    </StoreLayout>
  );
}
