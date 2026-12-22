import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { entryPersona } from "@/domain/care-foundation";
import { demoHead } from "@/lib/demo-head";
export const Route = createFileRoute("/demo")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { as?: string } => {
    const as = entryPersona(s["as"]);
    return as ? { as } : {};
  },
  beforeLoad: ({ location, search }) => {
    if (location.pathname !== "/demo" && location.pathname !== "/demo/")
      throw redirect({ to: "/demo", search, replace: true });
  },
  head: demoHead("Your care space", "A private care space with a named team and clear next steps."),
  component: () => <Outlet />,
});
