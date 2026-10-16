import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "Your account — Manipal Maternity CARE Companion" },
      {
        name: "description",
        content: "Your prototype account, profile and role.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AccountPage,
});

const ROLE_LABELS: Record<string, string> = {
  patient: "Patient",
  care_team: "Care team",
};

function AccountPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const accountQuery = useQuery({
    queryKey: ["account"],
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not signed in");
      const [profileResult, rolesResult] = await Promise.all([
        supabase.from("profiles").select("display_name").eq("id", user.id).single(),
        supabase.from("user_roles").select("role").eq("user_id", user.id),
      ]);
      if (profileResult.error) throw profileResult.error;
      if (rolesResult.error) throw rolesResult.error;
      return {
        email: user.email ?? "",
        displayName: profileResult.data?.display_name ?? "",
        roles: rolesResult.data.map((r) => r.role),
      };
    },
  });

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (displayName === null) return;
    setSaving(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { error } = user
      ? await supabase
          .from("profiles")
          .update({ display_name: displayName.trim() || null })
          .eq("id", user.id)
      : { error: new Error("Not signed in") };
    setSaving(false);
    if (error) {
      toast.error("Your name could not be saved. Please try again.");
      return;
    }
    toast.success("Your profile was saved.");
    queryClient.invalidateQueries({ queryKey: ["account"] });
  }

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const shownName = displayName ?? accountQuery.data?.displayName ?? "";

  return (
    <main id="main-content" className="flex-1 px-4 py-14 sm:py-20">
      <div className="mx-auto w-full max-w-2xl">
        <h1 className="text-3xl text-foreground sm:text-4xl">Your account</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Prototype account — synthetic sample data only.
        </p>

        {accountQuery.isPending && (
          <p className="mt-10 text-sm text-muted-foreground" role="status">
            Loading your account…
          </p>
        )}

        {accountQuery.isError && (
          <div
            role="alert"
            className="mt-10 rounded-lg border border-border bg-card p-6 text-sm text-foreground"
          >
            Your account details could not be loaded. Please try signing out and back in.
          </div>
        )}

        {accountQuery.isSuccess && (
          <div className="mt-10 space-y-6">
            <section
              aria-labelledby="profile-heading"
              className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)] sm:p-8"
            >
              <h2 id="profile-heading" className="text-xl text-foreground">
                Profile
              </h2>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex flex-col gap-1 sm:flex-row sm:gap-4">
                  <dt className="w-28 shrink-0 font-medium text-muted-foreground">Email</dt>
                  <dd className="text-foreground">{accountQuery.data.email}</dd>
                </div>
                <div className="flex flex-col gap-1 sm:flex-row sm:gap-4">
                  <dt className="w-28 shrink-0 font-medium text-muted-foreground">Role</dt>
                  <dd className="text-foreground">
                    {accountQuery.data.roles.length > 0
                      ? accountQuery.data.roles.map((r) => ROLE_LABELS[r] ?? r).join(", ")
                      : "No role assigned yet"}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-muted-foreground">
                Roles are assigned by the care-team administrators and cannot be changed here.
              </p>

              <form className="mt-6 space-y-4" onSubmit={handleSave}>
                <div className="space-y-2">
                  <Label htmlFor="account-display-name">Display name</Label>
                  <Input
                    id="account-display-name"
                    name="account-display-name"
                    type="text"
                    autoComplete="name"
                    value={shownName}
                    onChange={(e) => setDisplayName(e.target.value)}
                  />
                </div>
                <Button type="submit" className="min-h-11" disabled={saving}>
                  {saving ? "Saving…" : "Save profile"}
                </Button>
              </form>
            </section>

            <section
              aria-labelledby="session-heading"
              className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)] sm:p-8"
            >
              <h2 id="session-heading" className="text-xl text-foreground">
                Session
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Sign out of this prototype account on this device.
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-4 min-h-11"
                onClick={handleSignOut}
              >
                Sign out
              </Button>
            </section>

            <section
              aria-labelledby="next-steps-heading"
              className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)] sm:p-8"
            >
              <h2 id="next-steps-heading" className="text-xl text-foreground">
                Where to next
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Your account and profile are saved. The working features today live in the demo
                workspace, which uses synthetic sample data in this browser only.
              </p>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <Link
                  to="/demo"
                  className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Open the demo workspace
                </Link>
                <Link
                  to="/"
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-card px-6 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Back to home
                </Link>
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
