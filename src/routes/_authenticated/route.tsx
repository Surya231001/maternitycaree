import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";

// Client-only gate for the whole _authenticated subtree: the session lives in
// localStorage, which SSR cannot read, so this check must not run on the server.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    // getUser validates with the server; a stale cached session is rejected
    // and cleared client-side by the auth client itself.
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      throw redirect({ to: "/auth" });
    }
  },
  component: () => <Outlet />,
});
