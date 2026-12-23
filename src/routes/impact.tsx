import { createFileRoute, Navigate } from "@tanstack/react-router";

/** Results now open inside the floor manager's app. Older links still work. */
export const Route = createFileRoute("/impact")({
  ssr: false,
  component: () => <Navigate to="/demo" search={{ as: "sam" }} replace />,
});
