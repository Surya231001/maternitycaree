import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, UserRound, Check, CalendarDays, ArrowRight } from "lucide-react";
import { accessCareSpace } from "@/lib/care-space.functions";
import { field, readable, foundationSummary, roleLabel } from "@/domain/care-foundation";
import { demoHead } from "@/lib/demo-head";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

export const Route = createFileRoute("/demo/")({
  head: demoHead("Your care space", "Your plan, visits and care team, in a private visitor space."),
  component: CareWorkspace,
});
const date = (value: string) =>
  value
    ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(
        new Date(value.length === 10 ? value + "T12:00:00+05:30" : value),
      )
    : "Date to confirm";
function CareWorkspace() {
  const { as } = Route.useSearch();
  const api = useServerFn(accessCareSpace);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [resetOpen, setResetOpen] = useState(false);
  const [success, setSuccess] = useState("");
  const key = ["care-space", as ?? "current"];
  const query = useQuery({
    queryKey: key,
    queryFn: () => api({ data: { action: "read", ...(as ? { profile: as } : {}) } }),
    retry: false,
    staleTime: 0,
  });
  const mutate = useMutation({
    mutationFn: (data: { action: "switch" | "reset"; profile?: string }) => api({ data }),
    onSuccess: async (data, vars) => {
      qc.setQueryData(["care-space", "current"], data);
      setResetOpen(false);
      setSuccess(
        vars.action === "reset"
          ? "Your starting records are restored."
          : "Viewing as " + data.personas.find((p) => p.id === data.activeId)?.name,
      );
      await navigate({ to: "/demo", search: {}, replace: true });
      await qc.invalidateQueries({ queryKey: ["care-space"] });
    },
  });
  if (query.isPending)
    return (
      <main id="main-content" className="care-container py-16">
        <p role="status">Opening your private care space…</p>
      </main>
    );
  if (query.isError)
    return (
      <main id="main-content" className="care-container py-16">
        <h1 className="text-3xl">Your care space didn’t open.</h1>
        <p className="mt-4">We couldn’t load your records. Check your connection and try again.</p>
        <button className="care-button care-button-primary mt-6" onClick={() => query.refetch()}>
          Try again
        </button>
      </main>
    );
  const s = query.data;
  const { active } = foundationSummary(s);
  const isStaff = ["clinician", "coordinator", "admin"].includes(s.role);
  const plans = s.care_steps.filter((r) => field(r, "status") !== "done");
  const next = plans.find((r) => field(r, "id") === "step-asha-3") ?? plans[0];
  const visits = s.appointments;
  return (
    <main id="main-content" className="care-container py-8 sm:py-12">
      <div className="flex flex-wrap items-center gap-3 border-b border-border pb-5">
        <UserRound className="text-primary" aria-hidden="true" />
        <label id="persona-label" className="font-semibold">
          Viewing as
        </label>
        <Select
          value={s.activeId}
          onValueChange={(profile) => mutate.mutate({ action: "switch", profile })}
          disabled={mutate.isPending}
        >
          <SelectTrigger
            aria-labelledby="persona-label"
            className="min-h-11 w-[240px] max-w-full text-base"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {s.personas.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name} · {roleLabel[p.role]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <button
          className="care-button care-button-quiet sm:ml-auto"
          onClick={() => setResetOpen(true)}
          disabled={mutate.isPending}
        >
          <RefreshCw size={16} aria-hidden="true" /> Reset demo
        </button>
      </div>
      <p role="status" className="mt-3 text-primary">
        {mutate.isPending ? "Saving your choice…" : success}
      </p>
      {mutate.isError && (
        <p role="alert" className="mt-3 text-destructive">
          We couldn’t save this. Please try again.
        </p>
      )}
      <section className="grid gap-8 py-8 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">
            {roleLabel[s.role]} · Your care space
          </p>
          <h1 className="mt-3 text-4xl leading-tight">
            {s.activeId === "asha"
              ? "Good morning, Asha."
              : s.activeId === "ravi"
                ? "Here’s how you can help Asha this week."
                : `Welcome, ${active.name}.`}
          </h1>
          {s.activeId === "asha" ? (
            <>
              <p className="mt-4 text-xl">You’re 28 weeks.</p>
              <p className="mt-3 text-lg text-muted-foreground">
                Next: Haemoglobin test, due in 2 days.
              </p>
            </>
          ) : s.activeId === "anjali" ? (
            <p className="mt-4 text-lg">
              We’re sorry for your loss. Routine updates have stopped. Your care team will contact
              you personally.
            </p>
          ) : (
            <p className="mt-4 text-lg text-muted-foreground">
              {isStaff
                ? "Your assigned records are ready. Every concern has an owner."
                : s.role === "caregiver"
                  ? "Only the care Asha has chosen to share appears here."
                  : "Your next steps, visits and care team are together here."}
            </p>
          )}
        </div>
        <aside className="rounded-2xl bg-secondary p-6">
          <h2 className="text-xl">Your care team</h2>
          <p className="mt-4 font-semibold">Dr. Meera Iyer</p>
          <p className="text-muted-foreground">Care owner</p>
          <p className="mt-3">Dr. Kiran Shetty · Backup clinician</p>
          <p className="mt-2">Neha Kulkarni · Coordinator</p>
          <div className="mt-5 border-t border-primary/15 pt-4 text-muted-foreground">
            <p>{field(s.clinic, "name")}</p>
            <p>Monday to Saturday · 09:00–17:00</p>
          </div>
        </aside>
      </section>
      {s.care_steps.length > 0 && (
        <section className="border-t border-border py-8">
          <h2 className="text-2xl">{next ? "What comes next" : "Care plan"}</h2>
          <ul className="mt-4 divide-y divide-border">
            {s.care_steps.map((r) => (
              <li
                key={field(r, "id")}
                className="grid grid-cols-[1fr_auto] items-center gap-3 py-4"
              >
                <div>
                  <h3 className="font-sans text-lg">{field(r, "title")}</h3>
                  <p className="mt-1 text-muted-foreground">{field(r, "reason")}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Due {date(field(r, "due_end"))}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-sm text-primary">
                  {field(r, "status") === "done" && <Check size={14} aria-hidden="true" />}
                  {readable(field(r, "status"))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {visits.length > 0 && (
        <section className="border-t border-border py-8">
          <h2 className="text-2xl">Visits</h2>
          <ul className="mt-4 divide-y divide-border">
            {visits.map((r) => (
              <li key={field(r, "id")} className="flex flex-wrap items-center gap-3 py-4">
                <CalendarDays size={20} className="text-primary" aria-hidden="true" />
                <div className="flex-1">
                  <h3 className="font-sans text-lg">{field(r, "type")}</h3>
                  <p className="text-muted-foreground">
                    {date(field(r, "requested_for"))}
                    {field(r, "location") ? " · " + field(r, "location") : ""}
                  </p>
                  <p className="mt-1">
                    {field(r, "status") === "confirmed"
                      ? "Your visit is confirmed."
                      : field(r, "status") === "requested"
                        ? "Request received. This visit isn’t booked yet."
                        : readable(field(r, "status"))}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {s.tasks.length > 0 && (
        <section className="border-t border-border py-8">
          <h2 className="text-2xl">Follow-up tasks</h2>
          <ul className="mt-4 divide-y divide-border">
            {s.tasks.map((r) => (
              <li key={field(r, "id")} className="py-4">
                <h3 className="font-sans text-lg">{field(r, "title")}</h3>
                <p className="text-muted-foreground">
                  {readable(field(r, "status"))} · Due {date(field(r, "due_at"))}
                </p>
                {field(r, "outcome") && <p>{field(r, "outcome")}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {isStaff && (
        <section className="border-t border-border py-8">
          <h2 className="text-2xl">
            {s.role === "admin" ? "Access directory" : "Assigned people"}
          </h2>
          <ul className="mt-4 grid gap-x-8 divide-y divide-border sm:grid-cols-2">
            {s.profiles.map((r) => (
              <li key={field(r, "id")} className="py-4">
                <h3 className="font-sans text-lg">{field(r, "full_name")}</h3>
                <p className="text-muted-foreground">
                  {s.personas.find((p) => p.id === field(r, "id"))
                    ? roleLabel[s.personas.find((p) => p.id === field(r, "id"))!.role]
                    : ""}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {s.role === "admin" && (
        <section className="border-t border-border py-8">
          <h2 className="text-2xl">Audit trail</h2>
          <p className="mt-3">
            {s.audit_log.length} recorded changes. Clinical notes are not included.
          </p>
          <ul className="mt-4 divide-y divide-border">
            {s.audit_log.slice(-12).map((r) => (
              <li key={field(r, "id")} className="py-3">
                {readable(field(r, "action"))} · {readable(field(r, "entity"))} ·{" "}
                {date(field(r, "occurred_at"))}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="border-t border-border py-8">
        <h2 className="text-2xl">Explore another role</h2>
        <div className="mt-5 flex flex-wrap gap-3">
          {["asha", "ravi", "meera", "neha", "sam"]
            .filter((id) => id !== s.activeId)
            .map((id) => {
              const p = s.personas.find((p) => p.id === id)!;
              return (
                <button
                  key={id}
                  className="care-button care-button-quiet"
                  disabled={mutate.isPending}
                  onClick={() => mutate.mutate({ action: "switch", profile: id })}
                >
                  {roleLabel[p.role]} <ArrowRight size={16} aria-hidden="true" />
                </button>
              );
            })}
        </div>
        <p className="mt-5 text-sm text-muted-foreground">
          Your records stay until {date(s.expiresAt)}. Reset restores the starting records.
        </p>
      </section>
      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="rounded-2xl max-w-[calc(100%-2rem)] sm:max-w-md">
          <DialogTitle>Restore the starting records?</DialogTitle>
          <DialogDescription>
            This resets your private visitor space and returns you to Asha. Other visitors are not
            affected.
          </DialogDescription>
          <button
            className="care-button care-button-primary"
            disabled={mutate.isPending}
            onClick={() => mutate.mutate({ action: "reset" })}
          >
            Restore starting records
          </button>
          <button className="care-button care-button-quiet" onClick={() => setResetOpen(false)}>
            Keep my records
          </button>
          {mutate.isError && <p role="alert">We couldn’t save this. Please try again.</p>}
        </DialogContent>
      </Dialog>
    </main>
  );
}
