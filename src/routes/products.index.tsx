import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";

import { PageHeading, StoreLayout } from "@/components/store/layout";
import { EmptyPanel, ProductCard } from "@/components/store/product-card";
import { RouteError, RouteNotFound } from "@/components/store/route-error";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { categoriesQuery, productsQuery } from "@/lib/queries";

export const Route = createFileRoute("/products/")({
  validateSearch: (s: Record<string, unknown>): { q?: string; category?: string } => {
    const q = s["q"];
    const category = s["category"];
    return {
      ...(typeof q === "string" && q ? { q: q.slice(0, 80) } : {}),
      ...(typeof category === "string" && category ? { category } : {}),
    };
  },
  loaderDeps: ({ search }) => ({ q: search.q ?? "", category: search.category ?? "" }),
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(productsQuery(deps)),
      context.queryClient.ensureQueryData(categoriesQuery),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Store — ARCH NEMESIS" },
      { name: "description", content: "Browse every digital product on sale at ARCH NEMESIS. Search and filter by category." },
      { property: "og:title", content: "Store — ARCH NEMESIS" },
      { property: "og:description", content: "Browse every digital product on sale at ARCH NEMESIS." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Products,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Products() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const filter = { q: search.q ?? "", category: search.category ?? "" };
  const { data: products } = useSuspenseQuery(productsQuery(filter));
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const [text, setText] = useState(filter.q);

  useEffect(() => {
    const t = setTimeout(() => {
      if (text === filter.q) return;
      void navigate({ to: ".", search: (prev) => ({ ...(prev.category ? { category: prev.category } : {}), ...(text ? { q: text } : {}) }), replace: true });
    }, 300);
    return () => clearTimeout(t);
  }, [text, filter.q, navigate]);

  const pick = (id: string) =>
    void navigate({ to: ".", search: (prev) => ({ ...(prev.q ? { q: prev.q } : {}), ...(id ? { category: id } : {}) }) });

  return (
    <StoreLayout>
      <PageHeading title="Store" lead="Everything currently on sale." />
      <div className="mx-auto max-w-6xl px-4 pb-20">
        <div className="mb-8 flex flex-col gap-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Search products"
              aria-label="Search products"
              className="pl-9"
            />
          </div>
          {categories.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {[{ id: "", name: "All" }, ...categories].map((c) => (
                <button
                  key={c.id || "all"}
                  onClick={() => pick(c.id)}
                  className={cn(
                    "rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
                    filter.category === c.id ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/60",
                  )}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </div>
        {products.length === 0 ? (
          <EmptyPanel
            title={filter.q || filter.category ? "Nothing matches" : "No products yet"}
            body={filter.q || filter.category ? "Try a different search or category." : "Products will appear here as soon as they go on sale."}
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </div>
    </StoreLayout>
  );
}
