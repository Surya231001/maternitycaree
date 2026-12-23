import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import type { Impact } from "@/domain/care-foundation";
import { formatDay } from "@/domain/care-view";
import { addUp } from "@/domain/day-log";
import { REASONS, estimate, lostToUs, rupees } from "@/domain/ops";
import { getImpact } from "@/lib/care-space.functions";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCare } from "./space";
import { Section } from "./bits";
import { DayLog } from "./DayLog";

/** Any day's numbers, from the same records everyone else works in. */
export function DayNumbersView() {
  const { space: s } = useCare();
  const all = s.day.numbers;
  const [back, setBack] = useState(0);
  const day = all.find((d) => d.days_ago === back) ?? all[0];
  if (!day) return null;
  const past = all.filter((d) => d.days_ago > 0);
  const recent = addUp(past.filter((d) => d.days_ago <= 7));
  const before = addUp(past.filter((d) => d.days_ago > 7));
  const share = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : "None");
  const rows: [string, string, string][] = [
    ["Visits planned", String(day.visits), "Everyone"],
    ["Visits that couldn’t go ahead", String(day.affected), "Floor manager"],
    ["Of those, given a new time", `${day.sorted} of ${day.affected}`, "Care coordinator"],
    ["Urgent and same-day reports answered", `${day.reports_on_time} of ${day.reports}`, "Doctor"],
    ["Readings sent from home", String(day.home_readings), "Patient"],
    ["Visits mothers booked themselves", String(day.booked_by_mothers), "Patient"],
  ];
  return (
    <>
      <Section title="The day in numbers">
        <div className="flex gap-2 overflow-x-auto pb-2">
          {all.map((d) => (
            <button
              key={d.days_ago}
              aria-pressed={d === day}
              className={cn(
                "care-button shrink-0",
                d === day ? "care-button-primary" : "care-button-quiet",
              )}
              onClick={() => setBack(d.days_ago)}
            >
              {d.days_ago === 0 ? "Today" : formatDay(d.date)}
            </button>
          ))}
        </div>
        <dl className="mt-3 divide-y divide-border text-lg">
          {rows.map(([label, value, who]) => (
            <div key={label} className="flex items-baseline justify-between gap-4 py-3">
              <dt>
                {label}
                <span className="block text-sm text-muted-foreground">{who}</span>
              </dt>
              <dd className="shrink-0 font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-muted-foreground">
          Today is counted live from what everyone does. Past days are invented for the demo.
        </p>
      </Section>
      <Section title="Is it getting better?">
        <table className="w-full text-left text-lg">
          <thead>
            <tr className="border-b border-border">
              <th className="py-2 pr-3 font-semibold">Share of all</th>
              <th className="py-2 pr-3 font-semibold">Week before</th>
              <th className="py-2 font-semibold">Last 7 days</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            <tr>
              <td className="py-3 pr-3">Affected mothers given a new time</td>
              <td className="py-3 pr-3">{share(before.sorted, before.affected)}</td>
              <td className="py-3 font-semibold">{share(recent.sorted, recent.affected)}</td>
            </tr>
            <tr>
              <td className="py-3 pr-3">Reports answered in time</td>
              <td className="py-3 pr-3">{share(before.reports_on_time, before.reports)}</td>
              <td className="py-3 font-semibold">
                {share(recent.reports_on_time, recent.reports)}
              </td>
            </tr>
          </tbody>
        </table>
      </Section>
    </>
  );
}

/** For the floor manager: the day, then the longer view of care on time and where mothers gave birth. */
export function HospitalResults({ guided }: { guided: boolean }) {
  const load = useServerFn(getImpact);
  const query = useQuery({
    queryKey: ["care-impact"],
    queryFn: () => load(),
    retry: false,
    staleTime: 0,
  });
  return (
    <>
      {guided && <DayLog title="Ritu’s day, as everyone worked on it" />}
      <DayNumbersView />
      {!guided && <DayLog />}
      <Section title="Is every mother getting her care on time?">
        {query.isPending && <p role="status">Loading…</p>}
        {query.isError && (
          <>
            <p role="alert">We couldn’t load the totals. Check your connection and try again.</p>
            <button
              className="care-button care-button-primary mt-4"
              onClick={() => query.refetch()}
            >
              Try again
            </button>
          </>
        )}
        {query.data && <Results d={query.data} />}
      </Section>
    </>
  );
}

function Bar({ label, n, of, quiet }: { label: string; n: number; of: number; quiet?: boolean }) {
  return (
    <li>
      <div className="flex items-baseline justify-between gap-4">
        <span>{label}</span>
        <span className="font-semibold">{n}</span>
      </div>
      <div className="mt-1 h-3 rounded-r bg-muted" aria-hidden="true">
        <div
          className={`h-3 rounded-r ${quiet ? "bg-muted-foreground/50" : "bg-primary"}`}
          style={{ width: `${(n / of) * 100}%` }}
        />
      </div>
    </li>
  );
}

function Results({ d }: { d: Impact }) {
  const [keep, setKeep] = useState(25);
  const [bill, setBill] = useState("58000");
  const [margin, setMargin] = useState("30");
  const number = (text: string) => Number(text.replace(/\D/g, "")) || 0;
  const perDelivery = (number(bill) * Math.min(100, number(margin))) / 100;
  const e = estimate(d, keep, perDelivery);
  const left = d.registered - d.delivered_here;
  const ours = lostToUs(d.left_reasons);
  const most = Math.max(...REASONS.map((r) => d.left_reasons[r.id] ?? 0));
  const reasons = (mine: boolean) =>
    REASONS.filter((r) => r.ours === mine).map((r) => (
      <Bar key={r.id} label={r.label} n={d.left_reasons[r.id] ?? 0} of={most} quiet={!mine} />
    ));
  return (
    <>
      <section className="mt-4">
        <p className="mt-5 text-lg">
          <span className="font-display text-4xl text-primary">
            {d.mothers_current} of {d.mothers_counted}
          </span>
          <span className="mt-1 block">
            mothers in care now are up to date with every visit, scan and test.
          </span>
        </p>
        <ul className="mt-2 list-disc pl-5 text-lg">
          {d.mothers_overdue > 0 && (
            <li>
              {d.mothers_overdue === 1
                ? `1 has missed care${d.mothers_behind_late === 1 ? ", and she is in the last month of pregnancy" : ""}.`
                : `${d.mothers_overdue} have missed care. ${d.mothers_behind_late} of them are in the last month of pregnancy.`}
            </li>
          )}
          {d.mothers_no_plan > 0 && (
            <li>
              {d.mothers_no_plan} registered over a week ago and still{" "}
              {d.mothers_no_plan === 1 ? "has" : "have"} no approved plan.
            </li>
          )}
          {d.exits_loss + d.exits_referred > 0 && (
            <li>
              Not counted:{" "}
              {[
                d.exits_loss > 0 && `${d.exits_loss} after a pregnancy loss`,
                d.exits_referred > 0 && `${d.exits_referred} sent to a bigger hospital for safety`,
              ]
                .filter(Boolean)
                .join(", ")}
              .
            </li>
          )}
        </ul>
        <dl className="mt-5 divide-y divide-border text-lg">
          {(
            [
              ["Visits, scans and tests done on time", `${d.steps_on_time} of ${d.steps_due}`],
              ["Planned care taken off the list", String(d.steps_removed)],
              ["Affected visits given a new time today", `${d.day_moved} of ${d.day_affected}`],
              ["Mothers asked where they’ll give birth", `${d.plans_known} of ${d.plans_total}`],
              [
                `Typical time before a doctor opens an urgent report (target ${d.urgent_minutes} min)`,
                d.urgent_median_minutes === null ? "None yet" : `${d.urgent_median_minutes} min`,
              ],
              ["Calls and tasks past their date", `${d.tasks_overdue} of ${d.tasks_open}`],
            ] as const
          ).map(([label, n]) => (
            <div key={label} className="flex items-baseline justify-between gap-4 py-3">
              <dt>{label}</dt>
              <dd className="shrink-0 font-semibold">{n}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-muted-foreground">
          On time means at most 7 days late before 28 weeks, 3 days from 28 weeks and 2 days from 36
          weeks. A scan or test must be done before its window closes. The hospital’s doctors set
          the final limits.
        </p>
      </section>
      <section className="mt-9 border-t border-border pt-7">
        <h2 className="text-2xl">Where mothers gave birth, and why</h2>
        <p className="mt-4 text-lg">
          <span className="font-display text-4xl text-primary">{e.now}%</span>
          <span className="mt-1 block">
            of mothers who registered gave birth here: {d.delivered_here} of {d.registered}.
          </span>
        </p>
        {(d.left_reasons["referred"] ?? 0) > 0 && (
          <p className="mt-1 text-lg">
            Without the {d.left_reasons["referred"]} sent to a bigger hospital for safety, it is{" "}
            {Math.round(
              (d.delivered_here / (d.registered - (d.left_reasons["referred"] ?? 0))) * 100,
            )}
            %.
          </p>
        )}
        <p className="mt-1 text-muted-foreground">
          Invented numbers, six months, no patient names.
        </p>

        <p className="mt-5 text-lg">
          Many things decide where a mother gives birth: trust in her doctor, cost, family and
          distance. This tool can help only where our own service let her down. These are the
          reasons the {left} mothers gave.
        </p>
        <h3 className="mt-5 font-sans text-lg font-semibold">Our service let her down: {ours}</h3>
        <ul className="mt-3 grid gap-4 text-lg">{reasons(true)}</ul>
        <h3 className="mt-7 font-sans text-lg font-semibold">Other reasons: {left - ours}</h3>
        <ul className="mt-3 grid gap-4 text-lg">{reasons(false)}</ul>
      </section>

      <section className="mt-9 rounded-2xl bg-secondary p-6">
        <h2 className="text-2xl">What our part is worth</h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="keep" className="text-base">
              If we keep {keep}% of those {ours}
            </Label>
            <input
              id="keep"
              type="range"
              min={5}
              max={75}
              step={5}
              value={keep}
              onChange={(x) => setKeep(Number(x.target.value))}
              className="mt-2 h-11 w-full accent-primary"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="bill" className="text-base">
                Delivery bill, ₹
              </Label>
              <Input
                id="bill"
                inputMode="numeric"
                className="mt-2 min-h-11 bg-card text-base"
                value={bill}
                onChange={(x) => setBill(x.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="margin" className="text-base">
                Left after costs, %
              </Label>
              <Input
                id="margin"
                inputMode="numeric"
                className="mt-2 min-h-11 bg-card text-base"
                value={margin}
                onChange={(x) => setMargin(x.target.value)}
              />
            </div>
          </div>
        </div>
        <p className="mt-5 text-lg" role="status">
          <span className="font-display text-4xl text-primary">
            {e.more} more {e.more === 1 ? "birth" : "births"}
          </span>
          <span className="mt-1 block">
            From {e.now}% to {e.then}%, worth {rupees(e.money)} in six months after costs.
          </span>
          {e.payback !== undefined && (
            <span className="mt-1 block">
              This tool would cost {rupees(e.fee)} in that time. {e.payback}{" "}
              {e.payback === 1 ? "birth pays" : "births pay"} for it.
            </span>
          )}
        </p>
        <p className="mt-2 text-muted-foreground">
          An estimate, not a result. ₹58,000 is a typical private bill in a smaller city, and 30% is
          an assumption. Use your own hospital’s numbers.
        </p>
      </section>

      <section className="mt-9 border-t border-border pt-7">
        <h2 className="text-2xl">Where mothers drop off</h2>
        <ul className="mt-4 grid gap-4 text-lg">
          <Bar label="Registered" n={d.registered} of={d.registered} />
          <Bar label="Came for four visits" n={d.four_visits} of={d.registered} />
          <Bar label="Booked the birth here" n={d.delivery_booked} of={d.registered} />
          <Bar label="Gave birth here" n={d.delivered_here} of={d.registered} />
          <Bar label="Came for a check after birth" n={d.checked_after} of={d.registered} />
          <Bar label="Baby’s vaccines here" n={d.baby_vaccines_here} of={d.registered} />
        </ul>
      </section>
    </>
  );
}
