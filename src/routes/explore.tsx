import { createFileRoute, Navigate } from "@tanstack/react-router";

/** Older links open the sign-in page. */
export const Route = createFileRoute("/explore")({
  component: () => <Navigate to="/signin" search={{}} replace />,
});
