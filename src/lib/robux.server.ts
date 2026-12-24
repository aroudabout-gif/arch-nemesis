import { supabaseAdmin } from "@/integrations/supabase/client.server";

import { allGamepassesOwned } from "./roblox";
import { ownsGamepass } from "./roblox.server";
import { enqueueBotEvent, raiseAlert, recordAudit } from "./security.server";

async function takeLicenseKey(productId: string, orderItemId: string): Promise<string | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: free } = await supabaseAdmin.from("license_keys").select("id").eq("product_id", productId).is("assigned_order_item_id", null).limit(1);
    const id = free?.[0]?.id;
    if (!id) return null;
    const { data: taken } = await supabaseAdmin
      .from("license_keys")
      .update({ assigned_order_item_id: orderItemId, assigned_at: new Date().toISOString() })
      .eq("id", id)
      .is("assigned_order_item_id", null)
      .select("key_value");
    const key = taken?.[0]?.key_value;
    if (key) return key;
  }
  return null;
}

/** Releases what a paid order bought. Automatic products are delivered now; the rest wait for staff. */
export async function fulfilOrder(order: { id: string; user_id: string }, items: { id: string; product_id: string | null; quantity: number }[]) {
  const productIds = items.flatMap((i) => (i.product_id ? [i.product_id] : []));
  const { data: rules } = await supabaseAdmin.from("product_delivery").select("*").in("product_id", productIds);
  for (const item of items) {
    const rule = rules?.find((r) => r.product_id === item.product_id);
    const method = rule?.delivery_method ?? "instructions";
    const automatic = rule?.delivery_type === "automatic";
    for (let n = 0; n < item.quantity; n++) {
      let licenseKey: string | null = null;
      let filePath: string | null = null;
      let delivered = automatic;
      if (automatic && method === "license_key") {
        licenseKey = item.product_id ? await takeLicenseKey(item.product_id, item.id) : null;
        delivered = licenseKey !== null;
      } else if (automatic && method === "file") {
        filePath = rule?.file_path ?? null;
        delivered = filePath !== null;
      }
      const { error } = await supabaseAdmin.from("digital_deliveries").insert({
        order_id: order.id,
        order_item_id: item.id,
        product_id: item.product_id,
        user_id: order.user_id,
        delivery_method: method,
        instructions: rule?.instructions ?? "",
        license_key: licenseKey,
        file_path: filePath,
        status: delivered ? "delivered" : "pending",
        delivered_at: delivered ? new Date().toISOString() : null,
      });
      if (error) console.error("delivery not recorded", error.message);
    }
  }
}

export type RobuxItem = { name: string; gamepassId: number | null; robux: number | null; owned: boolean };
export type RobuxSettlement = {
  /** paid: confirmed just now. already_paid: confirmed earlier. waiting: Roblox says not owned yet. */
  state: "paid" | "already_paid" | "waiting" | "closed" | "not_robux" | "not_found" | "roblox_unavailable" | "gamepass_already_used";
  orderNumber: string;
  robloxUsername: string;
  items: RobuxItem[];
};

/**
 * Asks Roblox whether the buyer's account now owns every gamepass of the order, and marks the order paid only if it does.
 * A gamepass purchase is tied to one order item, so it can never pay for a second order.
 */
export async function settleRobuxOrder(orderId: string, checkedBy: string): Promise<RobuxSettlement> {
  const { data: order } = await supabaseAdmin
    .from("orders")
    .select("id, order_number, user_id, status, total_cents, currency, roblox_user_id, roblox_username, order_items(id, product_id, product_name, quantity, gamepass_id, robux_price, paid_at)")
    .eq("id", orderId)
    .maybeSingle();
  if (!order) return { state: "not_found", orderNumber: "", robloxUsername: "", items: [] };
  const items: RobuxItem[] = order.order_items.map((i) => ({ name: i.product_name, gamepassId: i.gamepass_id, robux: i.robux_price, owned: i.paid_at !== null }));
  const base = { orderNumber: order.order_number, robloxUsername: order.roblox_username ?? "", items };
  const robloxUserId = order.roblox_user_id;
  if (robloxUserId === null) return { state: "not_robux", ...base };
  if (order.status === "paid" || order.status === "completed") return { state: "already_paid", ...base };
  if (order.status !== "pending") return { state: "closed", ...base };

  for (const [index, row] of order.order_items.entries()) {
    const item = items[index];
    if (!item || row.paid_at !== null || row.gamepass_id === null) continue;
    let owned: boolean;
    try {
      owned = await ownsGamepass(robloxUserId, row.gamepass_id);
    } catch (e) {
      console.error("Roblox ownership check failed", e instanceof Error ? e.message : e);
      return { state: "roblox_unavailable", ...base };
    }
    if (!owned) continue;
    const { error: claimError } = await supabaseAdmin.from("gamepass_claims").insert({ roblox_user_id: robloxUserId, gamepass_id: row.gamepass_id, order_item_id: row.id });
    if (claimError) {
      const { data: claim } = await supabaseAdmin.from("gamepass_claims").select("order_item_id").eq("roblox_user_id", robloxUserId).eq("gamepass_id", row.gamepass_id).maybeSingle();
      if (claim?.order_item_id !== row.id) {
        await raiseAlert({
          severity: "high",
          reason: `Order ${order.order_number} tried to reuse a gamepass purchase that already paid for another order`,
          userId: order.user_id,
          orderId: order.id,
          dedupeKey: `gamepass-reuse:${order.id}`,
          metadata: { roblox_user_id: robloxUserId, gamepass_id: row.gamepass_id },
          recommendedSteps: "Do not deliver this order. Check the customer's other orders for the same gamepass.",
        });
        return { state: "gamepass_already_used", ...base };
      }
    }
    await supabaseAdmin.from("order_items").update({ paid_at: new Date().toISOString() }).eq("id", row.id);
    item.owned = true;
  }

  if (!allGamepassesOwned(items)) return { state: "waiting", ...base };

  // Only the request that flips the order from pending records the payment and delivers.
  const { data: flipped } = await supabaseAdmin.from("orders").update({ status: "paid" }).eq("id", order.id).eq("status", "pending").select("id");
  if (!flipped || flipped.length === 0) return { state: "already_paid", ...base };

  const gamepassIds = items.flatMap((i) => (i.gamepassId === null ? [] : [i.gamepassId]));
  const robux = items.reduce((sum, i) => sum + (i.robux ?? 0), 0);
  const { error: payError } = await supabaseAdmin.from("payments").insert({
    order_id: order.id,
    provider: "robux",
    transaction_ref: `roblox:${robloxUserId}:${gamepassIds.join("+")}`,
    amount_cents: order.total_cents,
    currency: order.currency,
    status: "succeeded",
  });
  if (payError) console.error("payment row not written", payError.message);
  await fulfilOrder({ id: order.id, user_id: order.user_id }, order.order_items);
  await recordAudit({
    actorId: order.user_id,
    eventType: "payment.robux_verified",
    result: "success",
    ip: null,
    userAgent: checkedBy,
    metadata: { order_id: order.id, order_number: order.order_number, roblox_user_id: robloxUserId, gamepass_ids: gamepassIds, robux },
  });
  await enqueueBotEvent("payment", "payment.verified", {
    order_id: order.order_number,
    status: "paid",
    verified_by: "Roblox confirms the buyer owns the gamepass",
    roblox_user: `${base.robloxUsername} (${robloxUserId})`,
    gamepass_ids: gamepassIds.join(", "),
    robux,
    account_id: order.user_id,
    checked_by: checkedBy,
    timestamp: new Date().toISOString(),
  });
  return { state: "paid", ...base };
}
