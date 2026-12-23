import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import type { Impact } from "@/domain/care-foundation";
import { REASONS, estimate, lostToUs, rupees } from "@/domain/ops";
import { getImpact } from "@/lib/care-space.functions";
import { demoHead } from "@/lib/demo-head";
import { AT, setStory, useStory } from "@/lib/story";
import { StoryNext, StoryNote } from "@/components/care/StoryGuide";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** For the head of maternity: is care on time this week, why did some mothers go elsewhere, and what is our part of that worth. */
export const Route = createFileRoute("/impact")({
  ssr: false,
  head: demoHead(
    "Is every mother getting her care on time?",
    "Care on time, visits saved, and why some mothers gave birth elsewhere.",
  ),
  component: ImpactPage,
});

function ImpactPage() {
  const load = useServerFn(getImpact);
  const navigate = useNavigate();
  const guided = useStory() === AT.results;
  const query = useQuery({
    queryKey: ["care-impact"],
    queryFn: () => load(),
    retry: false,
    staleTime: 0,
  });
  return (
    <main
      id="main-content"
      className={`mx-auto w-full max-w-3xl flex-1 px-5 sm:px-6 ${guided ? "pt-4 sm:pt-6" : "py-10"}`}
    >
      {guided && (
        <div className="mb-7">
          <StoryNote step={AT.results} ready={false} />
        </div>
      )}
      <h1 className="text-3xl leading-tight sm:text-4xl">
        Is every mother getting her care on time?
      </h1>
      {query.isPending && (
        <p role="status" className="mt-8">
          Loading…
        </p>
      )}
      {query.isError && (
        <div className="mt-8">
          <p role="alert">We couldn’t load the totals. Check your connection and try again.</p>
          <button className="care-button care-button-primary mt-4" onClick={() => query.refetch()}>
            Try again
          </button>
        </div>
      )}
      {query.data && <Results d={query.data} />}
      {guided ? (
        <StoryNext
          step={AT.results}
          busy={false}
          onNext={() => {
            setStory(null);
            void navigate({ to: "/explore", search: { done: true } });
          }}
        />
      ) : (
        <p className="mt-8">
          <Link to="/explore" className="font-semibold text-primary underline">
            Look around as someone else
          </Link>
        </p>
      )}
    </main>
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
                `Typical wait on an urgent report (target ${d.urgent_minutes} min)`,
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
