import { Link } from "@tanstack/react-router";
import { Package } from "lucide-react";

import { formatMoney } from "@/lib/format";

export interface ProductCardData {
  slug: string;
  name: string;
  short_description: string;
  price_cents: number;
  currency: string;
  image_url: string | null;
  is_featured: boolean;
}

export function ProductCard({ product }: { product: ProductCardData }) {
  return (
    <Link
      to="/products/$slug"
      params={{ slug: product.slug }}
      className="group flex flex-col overflow-hidden rounded-xl border bg-card transition-all hover:-translate-y-1 hover:border-primary/60 hover:glow-red"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            loading="lazy"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="grid size-full place-items-center text-muted-foreground">
            <Package className="size-10" />
          </div>
        )}
        {product.is_featured && (
          <span className="absolute left-3 top-3 rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-primary-foreground">
            Featured
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="truncate text-lg font-bold">{product.name}</h3>
        <p className="line-clamp-2 flex-1 text-sm text-muted-foreground">{product.short_description}</p>
        <p className="font-display text-xl font-bold text-primary">{formatMoney(product.price_cents, product.currency)}</p>
      </div>
    </Link>
  );
}

export function EmptyPanel({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed bg-card/50 px-6 py-14 text-center">
      <h3 className="text-xl font-bold">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{body}</p>
      {children && <div className="mt-6 flex justify-center gap-3">{children}</div>}
    </div>
  );
}
