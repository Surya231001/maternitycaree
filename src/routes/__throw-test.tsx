import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/__throw-test")({
  component: () => {
    throw new Error("temporary error-boundary verification");
  },
});
