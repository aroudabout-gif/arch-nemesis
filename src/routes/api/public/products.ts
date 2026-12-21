import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { Product, PRODUCT_COLUMNS, toProduct } from "@/lib/api-schemas/store";

export const Route = createFileRoute("/api/public/products")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listProducts",
        public: true,
        input: z.object({ q: z.string().max(80).optional() }),
        output: z.object({ products: z.array(Product) }),
        handler: async ({ input, supabase }) => {
          let query = supabase
            .from("products")
            .select(PRODUCT_COLUMNS)
            .eq("is_published", true)
            .order("is_featured", { ascending: false })
            .order("created_at", { ascending: false })
            .order("id")
            .limit(60);
          const q = (input.q ?? "").replace(/[%_]/g, "").trim();
          if (q) query = query.ilike("name", `%${q}%`);
          const { data, error } = await query;
          if (error) throw error;
          return { products: data.map(toProduct) };
        },
      }),
    ),
  },
});
