import { createFileRoute, redirect } from "@tanstack/react-router";

// /login was the M0 placeholder sign-in page. The real auth flow lives at
// /auth; keep the old URL working with a permanent redirect.
export const Route = createFileRoute("/login")({
  beforeLoad: () => {
    throw redirect({ to: "/auth", replace: true });
  },
});
