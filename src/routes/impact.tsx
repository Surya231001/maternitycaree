import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getImpact } from "@/lib/care-space.functions";
import { demoHead } from "@/lib/demo-head";

export const Route = createFileRoute("/impact")({
  ssr: false,
  head: demoHead("Impact", "Care totals for this demo, each with its formula and record count."),
  component: ImpactPage,
});

function ImpactPage() {
  const load = useServerFn(getImpact);
  const query = useQuery({
    queryKey: ["care-impact"],
    queryFn: () => load(),
    retry: false,
    staleTime: 0,
  });
  const d = query.data;
  const items = d
    ? [
        {
          title: "On-time care completion",
          value:
            d.steps_due > 0
              ? `${Math.round((d.steps_on_time / d.steps_due) * 100)}%`
              : "No data yet",
          formula:
            "Steps confirmed done by their due date ÷ steps already due. Cancelled steps, steps not needed and draft plans are left out.",
          count: `${d.steps_on_time} of ${d.steps_due} steps`,
        },
        {
          title: "Median urgent response time",
          value:
            d.urgent_median_minutes === null ? "No data yet" : `${d.urgent_median_minutes} min`,
          formula: "Middle value of (time acknowledged − time reported) for urgent reports.",
          count: `${d.urgent_count} acknowledged urgent ${d.urgent_count === 1 ? "report" : "reports"}`,
        },
        {
          title: "Overdue tasks",
          value: String(d.tasks_overdue),
          formula: "Open tasks whose due time has passed.",
          count: `${d.tasks_open} open ${d.tasks_open === 1 ? "task" : "tasks"}`,
        },
        {
          title: "Visits awaiting confirmation",
          value: String(d.visits_waiting),
          formula: "Visits requested or sent to scheduling and not yet confirmed.",
          count: `${d.visits_total} ${d.visits_total === 1 ? "visit" : "visits"} in total`,
        },
      ]
    : [];
  return (
    <main id="main-content" className="care-container py-10">
      <p className="text-sm font-semibold tracking-widest text-primary uppercase">Demo data</p>
      <h1 className="mt-3 text-3xl leading-tight sm:text-4xl">Impact</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted-foreground">
        Totals from the records in your private care space, counted on the server. They change as
        you use the demo. No patient names are shown.
      </p>
      {query.isPending && (
        <p role="status" className="mt-8">
          Loading totals…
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
      <dl className="mt-8 grid gap-4 sm:grid-cols-2">
        {items.map((i) => (
          <div key={i.title} className="rounded-2xl border border-border bg-card p-5">
            <dt className="text-lg font-semibold">{i.title}</dt>
            <dd className="mt-2">
              <span className="block font-display text-4xl text-primary" data-testid={i.title}>
                {i.value}
              </span>
              <span className="mt-3 block text-muted-foreground">{i.formula}</span>
              <span className="mt-2 block font-semibold">Records: {i.count}</span>
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/demo" search={{}} className="care-button care-button-primary">
          Open the demo
        </Link>
        <Link to="/" className="care-button care-button-quiet">
          Back to start
        </Link>
      </div>
      <p className="mt-8 font-semibold">Demo with fictional patients. Not for medical use.</p>
    </main>
  );
}
