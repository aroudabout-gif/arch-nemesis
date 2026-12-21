import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";

// The session lives in the browser, so this section renders client-side only.
// This gate protects pages; every table behind them is protected by database rules.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw redirect({ to: "/auth", search: { redirect: location.href } });
    return { userId: data.session.user.id };
  },
  component: () => <Outlet />,
});
