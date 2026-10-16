import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { LockKeyhole } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in or create an account — Manipal Maternity CARE Companion" },
      {
        name: "description",
        content:
          "Sign in or create a prototype account for the Manipal Maternity CARE Companion. Synthetic sample data only.",
      },
      {
        property: "og:title",
        content: "Sign in or create an account — Manipal Maternity CARE Companion",
      },
      {
        property: "og:description",
        content:
          "Sign in or create a prototype account for the Manipal Maternity CARE Companion. Synthetic sample data only.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "sign-in" | "sign-up";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmEmailSent, setConfirmEmailSent] = useState(false);

  // Already signed in? Go straight to the account page.
  useEffect(() => {
    // Validate against the server (getSession would trust a stale cached
    // session). A failed check also clears the stale session client-side.
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigate({ to: "/account", replace: true });
    });
  }, [navigate]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "sign-up") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: displayName.trim() || undefined },
          },
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          // Email confirmation is on: no session until the link is clicked.
          setConfirmEmailSent(true);
          return;
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;
      }
      navigate({ to: "/account" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSocial(provider: "google" | "lovable") {
    setError(null);
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      setError("Sign-in could not be started. Please try again.");
      return;
    }
    if (result.redirected) return; // browser is navigating to the provider
    navigate({ to: "/account" });
  }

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

          {confirmEmailSent ? (
            <div className="mt-6 text-center">
              <h1 className="text-3xl text-foreground">Check your email</h1>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                We sent a confirmation link to <strong>{email}</strong>. Open it to
                activate your account, then come back and sign in.
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-8 min-h-11 w-full"
                onClick={() => {
                  setConfirmEmailSent(false);
                  setMode("sign-in");
                }}
              >
                Back to sign in
              </Button>
            </div>
          ) : (
            <>
              <h1 className="mt-6 text-center text-3xl text-foreground">
                {mode === "sign-in" ? "Welcome back" : "Create your account"}
              </h1>
              <p className="mt-2 text-center text-sm text-muted-foreground">
                {mode === "sign-in"
                  ? "Sign in to the Manipal Maternity CARE Companion prototype."
                  : "Your profile is saved so it is here when you come back."}
              </p>

              <div
                role="status"
                className="mt-6 rounded-lg border border-border bg-accent px-4 py-3 text-sm font-medium text-accent-foreground"
              >
                Prototype accounts use synthetic sample data only. Do not enter real
                patient information.
              </div>

              <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
                {mode === "sign-up" && (
                  <div className="space-y-2">
                    <Label htmlFor="display-name">Display name</Label>
                    <Input
                      id="display-name"
                      name="display-name"
                      type="text"
                      autoComplete="name"
                      placeholder="e.g. Asha"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                    />
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="email">Email address</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                    required
                    minLength={6}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>

                {error && (
                  <p role="alert" className="text-sm font-medium text-destructive">
                    {error}
                  </p>
                )}

                <Button type="submit" className="min-h-11 w-full" disabled={busy}>
                  {busy
                    ? "Please wait…"
                    : mode === "sign-in"
                      ? "Sign in"
                      : "Create account"}
                </Button>
              </form>

              <div className="my-6 flex items-center gap-3" aria-hidden="true">
                <div className="h-px flex-1 bg-border" />
                <span className="text-xs text-muted-foreground">or continue with</span>
                <div className="h-px flex-1 bg-border" />
              </div>

              <div className="space-y-3">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 w-full"
                  onClick={() => handleSocial("google")}
                >
                  Continue with Google
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 w-full"
                  onClick={() => handleSocial("lovable")}
                >
                  Continue with Lovable
                </Button>
              </div>

              <p className="mt-6 text-center text-sm text-muted-foreground">
                {mode === "sign-in" ? "New here?" : "Already have an account?"}{" "}
                <button
                  type="button"
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                  onClick={() => {
                    setMode(mode === "sign-in" ? "sign-up" : "sign-in");
                    setError(null);
                  }}
                >
                  {mode === "sign-in" ? "Create an account" : "Sign in"}
                </button>
              </p>
            </>
          )}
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

