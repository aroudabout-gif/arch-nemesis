import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/download")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "createDownloadLink",
        input: z.object({ deliveryId: z.uuid() }),
        output: z.object({ url: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          // Row-level security only returns the caller's own delivered rows.
          const { data } = await supabase
            .from("digital_deliveries")
            .select("file_path, status, user_id")
            .eq("id", input.deliveryId)
            .maybeSingle();
          if (!data || data.user_id !== userId || data.status !== "delivered" || !data.file_path)
            throw apiError(404, "Download not found");
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const signed = await supabaseAdmin.storage.from("product-files").createSignedUrl(data.file_path, 300);
          if (!signed.data) throw apiError(404, "Download not found");
          return { url: signed.data.signedUrl };
        },
      }),
    ),
  },
});
