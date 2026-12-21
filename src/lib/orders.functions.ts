import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { orderTotalCents } from "./format";
import { enqueueBotEvent, recordAudit } from "./security.server";

const CreateOrder = z.object({
  items: z
    .array(z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).max(10) }))
    .min(1)
    .max(25),
});

/**
 * Creates a pending order. Prices come from the database, never from the browser.
 * The order stays "pending" until a payment provider confirms the payment server-side.
 */
export const createOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => CreateOrder.parse(d))
  .handler(async ({ data, context }) => {
    const ids = [...new Set(data.items.map((i) => i.productId))];
    const { data: products, error } = await context.supabase
      .from("products")
      .select("id, name, price_cents, currency")
      .in("id", ids)
      .eq("is_published", true);
    if (error) throw new Error("Could not read the products");
    const byId = new Map((products ?? []).map((p) => [p.id, p]));
    const lines = data.items.map((i) => ({ item: i, product: byId.get(i.productId) }));
    if (lines.some((l) => !l.product)) return { ok: false as const, error: "A product in your cart is no longer available." };
    const currencies = new Set(lines.map((l) => l.product?.currency));
    if (currencies.size > 1) return { ok: false as const, error: "Your cart mixes currencies. Check out one currency at a time." };
    const currency = lines[0]?.product?.currency ?? "USD";
    const total = orderTotalCents(lines.map((l) => ({ unitPriceCents: l.product?.price_cents ?? 0, quantity: l.item.quantity })));

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const email = typeof context.claims["email"] === "string" ? context.claims["email"] : "";
    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .insert({ user_id: context.userId, customer_email: email, total_cents: total, currency })
      .select("id, order_number")
      .single();
    if (orderError) throw new Error("Could not create the order");
    const { error: itemsError } = await supabaseAdmin.from("order_items").insert(
      lines.map((l) => ({
        order_id: order.id,
        product_id: l.item.productId,
        product_name: l.product?.name ?? "",
        unit_price_cents: l.product?.price_cents ?? 0,
        quantity: l.item.quantity,
      })),
    );
    if (itemsError) {
      await supabaseAdmin.from("orders").delete().eq("id", order.id);
      throw new Error("Could not create the order");
    }
    await recordAudit({
      actorId: context.userId,
      eventType: "order.created",
      result: "success",
      ip: null,
      userAgent: null,
      metadata: { order_id: order.id, order_number: order.order_number, total_cents: total, currency },
    });
    await enqueueBotEvent("payment", "order.created", {
      order_id: order.order_number,
      amount: total,
      currency,
      account_id: context.userId,
      status: "pending",
      timestamp: new Date().toISOString(),
    });
    return { ok: true as const, orderNumber: order.order_number };
  });

/** A 5-minute download link for a delivered file. RLS only returns the caller's own delivered rows. */
export const getDownloadUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ deliveryId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: delivery } = await context.supabase
      .from("digital_deliveries")
      .select("id, file_path, status, user_id")
      .eq("id", data.deliveryId)
      .maybeSingle();
    if (!delivery || delivery.user_id !== context.userId || delivery.status !== "delivered" || !delivery.file_path)
      return { url: null };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed } = await supabaseAdmin.storage.from("product-files").createSignedUrl(delivery.file_path, 300);
    return { url: signed?.signedUrl ?? null };
  });
