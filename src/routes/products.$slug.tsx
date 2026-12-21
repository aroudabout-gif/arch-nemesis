import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ChevronLeft, Package, ShieldCheck, ShoppingBag } from "lucide-react";
import { toast } from "sonner";

import { StoreLayout } from "@/components/store/layout";
import { RouteError, RouteNotFound } from "@/components/store/route-error";
import { Button } from "@/components/ui/button";
import { cart } from "@/lib/cart";
import { formatMoney } from "@/lib/format";
import { productQuery } from "@/lib/queries";

export const Route = createFileRoute("/products/$slug")({
  loader: async ({ context, params }) => {
    const product = await context.queryClient.ensureQueryData(productQuery(params.slug));
    if (!product) throw notFound();
    return { name: product.name, summary: product.short_description, image: product.image_url };
  },
  head: ({ loaderData }) => {
    if (!loaderData)
      return { meta: [{ title: "Product — ARCH NEMESIS" }, { name: "robots", content: "noindex" }] };
    const description = loaderData.summary || `${loaderData.name} on ARCH NEMESIS.`;
    return {
      meta: [
        { title: `${loaderData.name} — ARCH NEMESIS` },
        { name: "description", content: description },
        { property: "og:title", content: `${loaderData.name} — ARCH NEMESIS` },
        { property: "og:description", content: description },
        { property: "og:type", content: "product" },
        { name: "twitter:card", content: "summary_large_image" },
        ...(loaderData.image
          ? [
              { property: "og:image", content: loaderData.image },
              { name: "twitter:image", content: loaderData.image },
            ]
          : []),
      ],
    };
  },
  component: ProductPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function ProductPage() {
  const { slug } = Route.useParams();
  const { data: product } = useSuspenseQuery(productQuery(slug));
  if (!product) return null;
  const add = () => {
    cart.add({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      priceCents: product.price_cents,
      currency: product.currency,
      imageUrl: product.image_url,
    });
    toast.success(`${product.name} added to your cart`);
  };
  return (
    <StoreLayout>
      <div className="mx-auto max-w-6xl px-4 py-10">
        <Link to="/products" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-4" /> Store
        </Link>
        <div className="mt-6 grid gap-10 lg:grid-cols-2">
          <div className="aspect-[4/3] overflow-hidden rounded-2xl border bg-muted">
            {product.image_url ? (
              <img src={product.image_url} alt={product.name} fetchPriority="high" className="size-full object-cover" />
            ) : (
              <div className="grid size-full place-items-center text-muted-foreground">
                <Package className="size-14" />
              </div>
            )}
          </div>
          <div>
            <h1 className="text-4xl font-extrabold sm:text-5xl">{product.name}</h1>
            <p className="mt-4 font-display text-3xl font-bold text-primary">
              {formatMoney(product.price_cents, product.currency)}
            </p>
            {product.short_description && <p className="mt-5 text-lg text-muted-foreground">{product.short_description}</p>}
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" className="glow-red" onClick={add}>
                <ShoppingBag /> Add to cart
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/cart">View cart</Link>
              </Button>
            </div>
            <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
              <ShieldCheck className="size-4 text-primary" /> Released to your account only after verified payment.
            </p>
            {product.description && (
              <div className="mt-10 border-t pt-8">
                <h2 className="text-xl font-bold">Details</h2>
                <p className="mt-3 whitespace-pre-line text-muted-foreground">{product.description}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </StoreLayout>
  );
}
