import { z } from "zod/v4";

export const Product = z.object({
  id: z.uuid(),
  name: z.string(),
  summary: z.string(),
  description: z.string(),
  priceCents: z.number(),
  currency: z.string(),
  imageUrl: z.string().nullable(),
  featured: z.boolean(),
  categoryName: z.string().nullable(),
});

export const PRODUCT_COLUMNS =
  "id, name, short_description, description, price_cents, currency, image_url, is_featured, categories(name)";

export function toProduct(row: {
  id: string;
  name: string;
  short_description: string;
  description: string;
  price_cents: number;
  currency: string;
  image_url: string | null;
  is_featured: boolean;
  categories: { name: string } | null;
}) {
  return {
    id: row.id,
    name: row.name,
    summary: row.short_description,
    description: row.description,
    priceCents: row.price_cents,
    currency: row.currency,
    imageUrl: row.image_url,
    featured: row.is_featured,
    categoryName: row.categories?.name ?? null,
  };
}
