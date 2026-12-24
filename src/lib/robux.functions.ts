import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { parseGamepassId } from "./roblox";
import { gamepassInfo } from "./roblox.server";

/** Admin check of a gamepass link: reads its name and Robux price from Roblox. */
export const lookupGamepass = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ link: z.string().max(300) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: admin } = await context.supabase.rpc("is_admin", { _user_id: context.userId });
    if (!admin) throw new Error("Forbidden");
    const id = parseGamepassId(data.link);
    if (id === null) return { ok: false as const, error: "That isn't a Roblox gamepass link. It looks like roblox.com/game-pass/123456/Name." };
    try {
      const info = await gamepassInfo(id);
      if (!info) return { ok: false as const, error: "Roblox doesn't know a gamepass with that number." };
      return { ok: true as const, id, name: info.name, priceRobux: info.priceRobux, forSale: info.forSale };
    } catch {
      return { ok: false as const, error: "Roblox didn't answer. Try again in a moment." };
    }
  });

/** The buyer asks for their Robux payment to be checked. Roblox decides; the buyer's word is never enough. */
export const verifyRobuxPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ orderId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: own } = await context.supabase.from("orders").select("id").eq("id", data.orderId).eq("user_id", context.userId).maybeSingle();
    if (!own) throw new Error("Order not found");
    const { settleRobuxOrder } = await import("./robux.server");
    const result = await settleRobuxOrder(data.orderId, "customer");
    return { state: result.state, items: result.items.map((i) => ({ name: i.name, owned: i.owned })) };
  });
