import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiGet, apiHandlers } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/account")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getAccount",
        output: z.object({ displayName: z.string(), supportUrl: z.string(), privacyUrl: z.string() }),
        handler: async ({ supabase, userId, request }) => {
          const { data, error } = await supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle();
          if (error) throw error;
          const site = process.env["LOVABLE_SITE_URL"] ?? new URL(request.url).origin;
          return { displayName: data?.display_name ?? "", supportUrl: `${site}/support`, privacyUrl: `${site}/privacy` };
        },
      }),
      apiDelete({
        name: "deleteAccount",
        output: z.object({ deleted: z.boolean() }),
        handler: async ({ userId }) => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
          if (error) throw error;
          return { deleted: true };
        },
      }),
    ),
  },
});
