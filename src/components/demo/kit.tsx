import type { ReactNode } from "react";
import { AlertTriangle, Lock, Siren } from "lucide-react";

import type { Role, TriageClass } from "@/domain/types";
import { TRIAGE_LABEL } from "@/domain/labels";
import { useDemo } from "@/domain/useDemo";
import { cn } from "@/lib/utils";

export function PageHeader({ title, intro }: { title: string; intro?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="text-3xl text-foreground">{title}</h1>
      {intro && <p className="mt-2 max-w-2xl text-muted-foreground">{intro}</p>}
    </header>
  );
}

export function Panel({
  title,
  children,
  className,
  actions,
}: {
  title?: string;
  children: ReactNode;
  className?: string;
  actions?: ReactNode;
}) {
  return (
    <section
      className={cn(
        "rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]",
        className,
      )}
    >
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-xl text-foreground">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Pill({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "info" | "warn" | "danger" | "ok";
}) {
  const tones = {
    neutral: "bg-secondary text-secondary-foreground border-border",
    info: "bg-accent text-accent-foreground border-border",
    warn: "bg-banner text-banner-foreground border-border",
    danger: "bg-destructive text-destructive-foreground border-destructive",
    ok: "bg-primary/10 text-primary border-primary/30",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

export function TriageBadge({ value }: { value: TriageClass | null }) {
  if (value === null) return <Pill>Not yet assessed by a clinician</Pill>;
  if (value === "emergency_now")
    return (
      <Pill tone="danger">
        <Siren className="size-3.5" aria-hidden /> {TRIAGE_LABEL[value]}
      </Pill>
    );
  if (value === "urgent_clinical_contact")
    return (
      <Pill tone="warn">
        <AlertTriangle className="size-3.5" aria-hidden /> {TRIAGE_LABEL[value]}
      </Pill>
    );
  return <Pill tone={value === "routine" ? "neutral" : "info"}>{TRIAGE_LABEL[value]}</Pill>;
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
      {children}
    </p>
  );
}

export function Gated({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-lg border border-border bg-muted p-3 text-sm text-muted-foreground">
      <Lock className="mt-0.5 size-4 shrink-0" aria-hidden /> <span>{children}</span>
    </p>
  );
}

export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { me } = useDemo();
  if (me.revoked || !roles.includes(me.role)) {
    return (
      <div
        role="alert"
        className="mx-auto max-w-lg rounded-xl border border-border bg-card p-6 text-center"
      >
        <Lock className="mx-auto size-8 text-muted-foreground" aria-hidden />
        <h1 className="mt-3 text-2xl">Access not permitted</h1>
        <p className="mt-2 text-muted-foreground">
          {me.revoked
            ? "This demo account's access has been revoked."
            : "Your current demo role can't open this area."}{" "}
          Switch persona above.
        </p>
      </div>
    );
  }
  return <>{children}</>;
}

export const inputCls =
  "min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-base text-foreground focus-visible:outline-2 focus-visible:outline-ring";

export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-foreground">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
