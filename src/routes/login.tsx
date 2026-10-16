import { createFileRoute, Link } from "@tanstack/react-router";
import { LockKeyhole } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — Manipal Maternity CARE Companion" },
      {
        name: "description",
        content:
          "Prototype sign-in screen for the Manipal Maternity CARE Companion. Authentication is not yet connected.",
      },
      {
        property: "og:title",
        content: "Sign in — Manipal Maternity CARE Companion",
      },
      {
        property: "og:description",
        content:
          "Prototype sign-in screen for the Manipal Maternity CARE Companion. Authentication is not yet connected.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  return (
    <main
      id="main-content"
      className="flex flex-1 items-center justify-center px-4 py-14 sm:py-20"
    >
      <div className="w-full max-w-md">
        <div className="rounded-2xl border border-border bg-card p-8 shadow-[var(--shadow-soft)] sm:p-10">
          <div
            className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-secondary text-primary"
            aria-hidden="true"
          >
            <LockKeyhole className="size-6" />
          </div>
          <h1 className="mt-6 text-center text-3xl text-foreground">
            Welcome back
          </h1>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            Sign in to the Manipal Maternity CARE Companion prototype.
          </p>

          <div
            role="status"
            className="mt-6 rounded-lg border border-border bg-accent px-4 py-3 text-sm font-medium text-accent-foreground"
          >
            Sign-in not yet connected. Authentication will be enabled in a
            later milestone — no credentials are collected or checked.
          </div>

          <form className="mt-6 space-y-5" aria-describedby="login-disabled-note">
            <div className="space-y-2">
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                disabled
                aria-describedby="login-disabled-note"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                disabled
                aria-describedby="login-disabled-note"
              />
            </div>
            <p id="login-disabled-note" className="text-xs text-muted-foreground">
              These fields are disabled because sign-in is not yet connected.
            </p>
            <Button type="button" className="min-h-11 w-full" disabled>
              Sign in
            </Button>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          <Link
            to="/"
            className="font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Back to home
          </Link>
        </p>
      </div>
    </main>
  );
}
