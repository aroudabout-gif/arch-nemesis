import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, KeyRound, Lock, ShieldCheck, Zap } from "lucide-react";

import { StoreLayout } from "@/components/store/layout";
import { EmptyPanel, ProductCard } from "@/components/store/product-card";
import { RouteError, RouteNotFound } from "@/components/store/route-error";
import { Button } from "@/components/ui/button";
import { categoriesQuery, productsQuery, settingsQuery } from "@/lib/queries";

const ALL = productsQuery({ q: "", category: "" });

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ARCH NEMESIS — Premium digital marketplace" },
      { name: "description", content: "Premium digital goods from ARCH NEMESIS. Payment is verified before anything is released." },
      { property: "og:title", content: "ARCH NEMESIS — Premium digital marketplace" },
      { property: "og:description", content: "Premium digital goods. Payment verified before anything is released." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(settingsQuery),
      context.queryClient.ensureQueryData(ALL),
      context.queryClient.ensureQueryData(categoriesQuery),
    ]);
  },
  component: Home,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const PILLARS = [
  { icon: ShieldCheck, title: "Verified payment", body: "An order is only marked paid after the payment provider confirms it to our server." },
  { icon: Zap, title: "Fast release", body: "Automatic products unlock the moment payment clears. Manual ones are tracked until delivered." },
  { icon: Lock, title: "Private downloads", body: "Files sit behind expiring links tied to your account, never a public URL." },
  { icon: KeyRound, title: "Your library", body: "Every purchase, key and download stays in your account, on the web and in the app." },
];

function Home() {
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const { data: products } = useSuspenseQuery(ALL);
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const featured = products.filter((p) => p.is_featured).slice(0, 3);
  const shown = (featured.length > 0 ? featured : products).slice(0, 6);

  return (
    <StoreLayout>
      <section className="relative overflow-hidden border-b">
        <div className="absolute inset-0 grid-fade" aria-hidden />
        <div
          className="absolute left-1/2 top-[-18rem] size-[44rem] -translate-x-1/2 rounded-full bg-primary/25 blur-[140px] animate-pulse-glow"
          aria-hidden
        />
        <div className="relative mx-auto max-w-6xl px-4 pb-24 pt-20 sm:pt-28">
          <p className="animate-rise text-xs font-bold uppercase tracking-[0.4em] text-primary">ARCH NEMESIS</p>
          <h1
            className="animate-rise mt-5 max-w-4xl text-5xl font-extrabold leading-[1.02] sm:text-7xl"
            style={{ animationDelay: "80ms" }}
          >
            {settings?.hero_title ?? "Digital goods. Delivered without mercy."}
          </h1>
          <p className="animate-rise mt-6 max-w-xl text-lg text-muted-foreground" style={{ animationDelay: "160ms" }}>
            {settings?.hero_subtitle}
          </p>
          <div className="animate-rise mt-9 flex flex-wrap gap-3" style={{ animationDelay: "240ms" }}>
            <Button asChild size="lg" className="glow-red">
              <Link to="/products">
                Enter the store <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/about">Who we are</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="mb-8 flex items-end justify-between gap-4">
          <h2 className="text-3xl font-extrabold">{featured.length > 0 ? "Featured" : "Latest"}</h2>
          <Link to="/products" className="text-sm text-primary hover:underline">
            View all
          </Link>
        </div>
        {shown.length === 0 ? (
          <EmptyPanel title="The vault is being stocked" body="No products are on sale yet. Check back shortly." />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>

      {categories.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-16">
          <h2 className="mb-6 text-3xl font-extrabold">Categories</h2>
          <div className="flex flex-wrap gap-3">
            {categories.map((c) => (
              <Link
                key={c.id}
                to="/products"
                search={{ category: c.id }}
                className="rounded-full border bg-card px-5 py-2.5 text-sm font-semibold transition-colors hover:border-primary hover:text-primary"
              >
                {c.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="border-t bg-card/40">
        <div className="mx-auto grid max-w-6xl gap-5 px-4 py-16 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map((p) => (
            <div key={p.title} className="rounded-xl glass-panel p-6">
              <p.icon className="size-6 text-primary" />
              <h3 className="mt-4 text-lg font-bold">{p.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{p.body}</p>
            </div>
          ))}
        </div>
      </section>
    </StoreLayout>
  );
}
