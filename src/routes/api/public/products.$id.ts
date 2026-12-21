import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { Product, PRODUCT_COLUMNS, toProduct } from "@/lib/api-schemas/store";

export const Route = createFileRoute("/api/public/products/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getProduct",
        public: true,
        input: z.object({ id: z.uuid() }),
        output: Product,
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase
            .from("products")
            .select(PRODUCT_COLUMNS)
            .eq("id", input.id)
            .eq("is_published", true)
            .maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Product not found");
          return toProduct(data);
        },
      }),
    ),
  },
});
