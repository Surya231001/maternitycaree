import { createFileRoute, Outlet } from "@tanstack/react-router";

import { RequireRole } from "@/components/demo/kit";

export const Route = createFileRoute("/demo/care")({
  component: () => (
    <RequireRole roles={["clinician"]}>
      <Outlet />
    </RequireRole>
  ),
});
