import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
function leafRouteId(path: string) {
  const router = createRouter({
    routeTree,
    context: { queryClient: new QueryClient() },
  });
  return router.matchRoutes(path).at(-1)?.routeId;
}

describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    expect(leafRouteId("/")).not.toBe(rootRouteId);
  });

  it("matches the login page at /login", () => {
    expect(leafRouteId("/login")).toBe("/login");
  });

  it("falls back to the root not-found component for unknown paths", () => {
    expect(leafRouteId("/this-page-does-not-exist")).toBe(rootRouteId);
  });
});
