import type { ReactNode } from "react";
import { CalendarDays, Check, CircleDashed, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import { field, type CareSpace } from "@/domain/care-foundation";
import {
  STEP_LABEL,
  TEAM_ROLE,
  dueLabel,
  formatDay,
  formatTime,
  visitDay,
  visitStatus,
  type CareRow,
} from "@/domain/care-view";
import { isExtraStep } from "@/domain/care-health";

const TONE = {
  teal: "bg-secondary text-secondary-foreground",
  coral: "bg-accent text-accent-foreground",
  quiet: "bg-muted text-muted-foreground",
} as const;
export function Pill({
  tone = "teal",
  children,
}: {
  tone?: keyof typeof TONE;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold whitespace-nowrap",
        TONE[tone],
      )}
    >
      {children}
    </span>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-sm font-semibold tracking-widest text-primary uppercase">{children}</p>;
}

export function Section({
  title,
  children,
  aside,
}: {
  title: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <section className="border-t border-border py-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">{title}</h2>
        {aside}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-3 rounded-2xl bg-muted p-4 text-muted-foreground">
      <CircleDashed size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** One visit. The wording comes from the visit's stored status, so it never reads as booked early. */
export function VisitItem({
  visit,
  who,
  action,
}: {
  visit: CareRow;
  who?: string;
  action?: ReactNode;
}) {
  const status = visitStatus(field(visit, "status"));
  const confirmedFor = field(visit, "confirmed_for");
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 py-4">
      <CalendarDays size={22} className="mt-1 text-primary" aria-hidden="true" />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="font-sans text-lg font-semibold">
            {sentence(field(visit, "type"))}
            {who ? ` · ${who}` : ""}
          </h3>
          <Pill tone={status.booked ? "teal" : "quiet"}>
            {status.booked && <Check size={14} aria-hidden="true" />}
            {status.label}
          </Pill>
        </div>
        <p className="mt-1 text-muted-foreground">
          {status.booked ? "" : field(visit, "status") === "missed" ? "" : "Asked for "}
          {formatDay(visitDay(visit))}
          {status.booked && confirmedFor ? `, ${formatTime(confirmedFor)}` : ""}
        </p>
        {field(visit, "location") && (
          <p className="mt-1 flex items-center gap-1 text-muted-foreground">
            <MapPin size={16} aria-hidden="true" /> {field(visit, "location")}
          </p>
        )}
        <p className="mt-1">{status.text}</p>
        {action && <div className="mt-3">{action}</div>}
      </div>
    </li>
  );
}

/** A plan step on a timeline rail: done steps are quiet, the next step carries the accent. */
export function StepItem({ step, today, help }: { step: CareRow; today: string; help?: string }) {
  const status = field(step, "status");
  const start = field(step, "due_start");
  const end = field(step, "due_end");
  const done = status === "done";
  return (
    <li className="relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 pb-6 last:pb-0">
      <span
        aria-hidden="true"
        className="absolute top-7 bottom-0 left-[13px] w-px bg-border [li:last-child>&]:hidden"
      />
      <span
        aria-hidden="true"
        className={cn(
          "relative mt-0.5 grid size-7 place-items-center rounded-full border-2",
          done && "border-primary bg-primary text-primary-foreground",
          status === "next" && "border-accent-foreground bg-accent",
          !done && status !== "next" && "border-border bg-card",
        )}
      >
        {done && <Check size={14} />}
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className={cn("font-sans text-lg font-semibold", done && "text-muted-foreground")}>
            {field(step, "title")}
          </h3>
          <Pill
            tone={status === "next" ? "coral" : done || status === "confirmed" ? "teal" : "quiet"}
          >
            {STEP_LABEL[status] ?? status}
          </Pill>
          {isExtraStep(step) && !done && <Pill tone="coral">Added for you</Pill>}
        </div>
        <p className="mt-1 text-muted-foreground">{field(step, "reason")}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {done
            ? `Done ${formatDay(field(step, "completed_at"))} · from the ${field(step, "confirmation_source")}`
            : start === end
              ? `${formatDay(end)} · ${dueLabel(end, today)}`
              : `${formatDay(start)} to ${formatDay(end)}`}
        </p>
        {help && <p className="mt-2 rounded-xl bg-secondary p-3 font-semibold">{help}</p>}
      </div>
    </li>
  );
}

export function CareTeam({ space }: { space: CareSpace }) {
  return (
    <aside className="rounded-2xl bg-secondary p-6">
      <h2 className="text-xl">Your care team</h2>
      <ul className="mt-4 space-y-3">
        {space.care_team.map((m) => (
          <li key={field(m, "id")}>
            <p className="font-semibold">{field(m, "name")}</p>
            <p className="text-muted-foreground">
              {TEAM_ROLE[field(m, "assignment_role")] ?? field(m, "assignment_role")}
            </p>
          </li>
        ))}
      </ul>
      <div className="mt-5 border-t border-primary/15 pt-4 text-muted-foreground">
        <p>{field(space.clinic, "name")}</p>
        <p>
          {field(space.clinic, "opening_days")} · {field(space.clinic, "opening_time").slice(0, 5)}–
          {field(space.clinic, "closing_time").slice(0, 5)}
        </p>
      </div>
    </aside>
  );
}
