import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/throw-test")({
  component: () => {
    // Throw only on the client so hydration triggers the error boundary.
    if (typeof window !== "undefined") {
      throw new Error("temporary error-boundary verification");
    }
    return <p>server render ok</p>;
  },
});
