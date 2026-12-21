import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";

const Order = z.object({
  id: z.uuid(),
  orderNumber: z.string(),
  status: z.enum(["pending", "paid", "completed", "failed", "refunded", "cancelled"]),
  totalCents: z.number(),
  currency: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
  items: z.array(z.string()),
});
const Delivery = z.object({
  id: z.uuid(),
  productName: z.string(),
  licenseKey: z.string().nullable(),
  instructions: z.string(),
  hasFile: z.boolean(),
});

const iso = (value: string) => new Date(value).toISOString();

export const Route = createFileRoute("/api/public/library")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getLibrary",
        output: z.object({ orders: z.array(Order), deliveries: z.array(Delivery) }),
        handler: async ({ supabase, userId }) => {
          const [orders, deliveries] = await Promise.all([
            supabase
              .from("orders")
              .select("id, order_number, status, total_cents, currency, created_at, order_items(product_name, quantity)")
              .eq("user_id", userId)
              .order("created_at", { ascending: false })
              .limit(50),
            supabase
              .from("digital_deliveries")
              .select("id, license_key, instructions, file_path, order_items(product_name)")
              .eq("user_id", userId)
              .eq("status", "delivered")
              .order("delivered_at", { ascending: false })
              .limit(100),
          ]);
          if (orders.error) throw orders.error;
          if (deliveries.error) throw deliveries.error;
          return {
            orders: orders.data.map((o) => ({
              id: o.id,
              orderNumber: o.order_number,
              status: o.status as z.infer<typeof Order>["status"],
              totalCents: o.total_cents,
              currency: o.currency,
              createdAt: iso(o.created_at),
              items: o.order_items.map((i) => `${i.product_name} × ${i.quantity}`),
            })),
            deliveries: deliveries.data.map((d) => ({
              id: d.id,
              productName: d.order_items?.product_name ?? "Product",
              licenseKey: d.license_key,
              instructions: d.instructions,
              hasFile: d.file_path !== null,
            })),
          };
        },
      }),
    ),
  },
});
