import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const here = import.meta.dirname;
const stubs = path.join(here, "stubs.ts");
/** Old demo screens already redirect to /demo; sign-in pages go home here, since accounts are off. */
const UNUSED =
  /\/src\/routes\/(demo\.(patient|care|admin|caregiver|ops)\b.*|auth|login|_authenticated\/.*|api\/.*)\.tsx?$/;
const leaveOut: Plugin = {
  name: "leave-out-unused-routes",
  enforce: "pre",
  transform(code, id) {
    if (!UNUSED.test(id)) return null;
    const route = /createFileRoute\(\s*"([^"]+)"/.exec(code)?.[1];
    if (!route) return null;
    return `import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute(${JSON.stringify(route)})({ beforeLoad: () => { throw redirect({ to: ${JSON.stringify(route.startsWith("/demo") ? "/demo" : "/")} }); } });`;
  },
};

/** The public demo: the same screens and database, without accounts or AI. See README. */
export default defineConfig({
  root: here,
  publicDir: false,
  plugins: [leaveOut, tailwindcss(), react()],
  resolve: {
    alias: [
      { find: "@/lib/care-space.functions", replacement: path.join(here, "api-client.ts") },
      { find: /^@\/integrations\/supabase\/client$/, replacement: stubs },
      { find: "@/lib/ai.server", replacement: stubs },
      { find: /^(@tanstack\/react-start|ai)$/, replacement: stubs },
      { find: "@", replacement: path.join(here, "../src") },
    ],
    dedupe: ["react", "react-dom"],
  },
  build: { outDir: path.join(here, "../dist-demo/site"), emptyOutDir: true },
});
