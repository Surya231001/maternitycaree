import { createFileRoute, Outlet } from "@tanstack/react-router";

import { RequireRole } from "@/components/demo/kit";

export const Route = createFileRoute("/demo/patient")({
  component: () => (
    <RequireRole roles={["patient"]}>
      <Outlet />
    </RequireRole>
  ),
});
