import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { orderTotalCents } from "./format";
import { gamepassLink, isRobloxUsername } from "./roblox";
import { enqueueBotEvent, recordAudit } from "./security.server";

const CreateOrder = z.object({
  items: z
    .array(z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).max(10) }))
    .min(1)
    .max(25),
  robloxUsername: z.string().trim().max(20).optional(),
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
      .select("id, name, price_cents, currency, gamepass_id")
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

    // Robux orders: the buyer names their Roblox account, which must not own the gamepasses yet, so a later purchase can be confirmed.
    const robuxLines = lines.filter((l) => l.product?.gamepass_id != null);
    let robloxUser: { id: number; name: string } | null = null;
    const robuxPrices = new Map<string, number | null>();
    if (robuxLines.length > 0) {
      if (robuxLines.length !== lines.length)
        return { ok: false as const, error: "Your cart mixes Robux products with others. Check them out separately." };
      if (robuxLines.some((l) => l.item.quantity !== 1))
        return { ok: false as const, error: "A gamepass can only be bought once per Roblox account, so set each quantity to 1." };
      const username = data.robloxUsername ?? "";
      if (!isRobloxUsername(username)) return { ok: false as const, error: "Enter your Roblox username (3–20 letters, numbers or underscores)." };
      const { resolveRobloxUser, ownsGamepass, gamepassInfo } = await import("./roblox.server");
      try {
        robloxUser = await resolveRobloxUser(username);
        if (!robloxUser) return { ok: false as const, error: `Roblox has no account called "${username}". Check the spelling.` };
        for (const l of robuxLines) {
          const gamepassId = l.product?.gamepass_id ?? 0;
          const info = await gamepassInfo(gamepassId);
          if (!info || !info.forSale) return { ok: false as const, error: `${l.product?.name ?? "A product"} can't be paid for right now: its gamepass is not on sale.` };
          robuxPrices.set(l.item.productId, info.priceRobux);
          const { data: used } = await supabaseAdmin.from("gamepass_claims").select("order_item_id").eq("roblox_user_id", robloxUser.id).eq("gamepass_id", gamepassId).maybeSingle();
          if (used || (await ownsGamepass(robloxUser.id, gamepassId)))
            return {
              ok: false as const,
              error: `The Roblox account ${robloxUser.name} already owns the gamepass for ${l.product?.name ?? "a product"}, so a new payment can't be confirmed. Use another Roblox account or contact support.`,
            };
        }
      } catch {
        return { ok: false as const, error: "Roblox didn't answer, so the order wasn't created. Try again in a moment." };
      }
    }

    const email = typeof context.claims["email"] === "string" ? context.claims["email"] : "";
    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .insert({
        user_id: context.userId,
        customer_email: email,
        total_cents: total,
        currency,
        ...(robloxUser ? { roblox_user_id: robloxUser.id, roblox_username: robloxUser.name } : {}),
      })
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
        ...(l.product?.gamepass_id != null
          ? { gamepass_id: l.product.gamepass_id, gamepass_url: gamepassLink(l.product.gamepass_id), robux_price: robuxPrices.get(l.item.productId) ?? null }
          : {}),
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
      ...(robloxUser ? { payment_method: "Robux gamepass (not paid yet)", roblox_user: robloxUser.name } : {}),
      timestamp: new Date().toISOString(),
    });
    return { ok: true as const, orderNumber: order.order_number, orderId: order.id, robux: robloxUser !== null };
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
