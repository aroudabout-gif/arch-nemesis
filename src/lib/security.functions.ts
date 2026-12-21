import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, getRequestIP } from "@tanstack/react-start/server";
import { z } from "zod";

import { checkFailedLogins, enqueueBotEvent, maskEmail, recordAudit } from "./security.server";

const AuthEvent = z.object({
  type: z.enum(["login.success", "login.failed", "register", "logout", "password_reset.requested"]),
  email: z.string().trim().toLowerCase().email().max(255),
});

/** Records a sign-in event for the security log. Never receives passwords or tokens. */
export const logAuthEvent = createServerFn({ method: "POST" })
  .inputValidator((d) => AuthEvent.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const ip = getRequestIP({ xForwardedFor: true }) ?? null;
    const userAgent = getRequestHeader("user-agent")?.slice(0, 300) ?? null;
    const bearer = getRequestHeader("authorization")?.replace(/^Bearer /, "");
    let actorId: string | null = null;
    let staff = false;
    if (bearer && data.type !== "login.failed") {
      const { data: u } = await supabaseAdmin.auth.getUser(bearer);
      actorId = u.user?.id ?? null;
      if (actorId) {
        const { data: roles } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", actorId);
        staff = (roles ?? []).some((r) => r.role !== "customer");
      }
    }
    // A success or logout without a valid session is not trustworthy: store it as unverified.
    const verified = data.type === "login.failed" || data.type === "password_reset.requested" || actorId !== null;
    const eventType = staff && (data.type === "login.success" || data.type === "logout") ? `admin.${data.type}` : data.type;
    const result = data.type === "login.failed" ? "failed" : verified ? "success" : "unverified";
    await recordAudit({ actorId, eventType, result, ip, userAgent, metadata: { email: data.email } });
    await enqueueBotEvent("login", eventType, {
      account: actorId ?? maskEmail(data.email),
      result,
      ip_address: ip,
      device: userAgent,
      timestamp: new Date().toISOString(),
    });
    if (data.type === "login.failed") await checkFailedLogins(ip, data.email);
    return { ok: true };
  });
