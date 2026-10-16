import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";

// Client-only gate for the whole _authenticated subtree: the session lives in
// localStorage, which SSR cannot read, so this check must not run on the server.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      // The cached session may be stale (revoked server-side): clear it so
      // the rest of the app stops treating the visitor as signed in.
      await supabase.auth.signOut();
      throw redirect({ to: "/auth" });
    }
  },
  component: () => <Outlet />,
});
