import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getImpact } from "@/lib/care-space.functions";
import { demoHead } from "@/lib/demo-head";

/** For the head of maternity. One question: are urgent reports answered in time? */
export const Route = createFileRoute("/impact")({
  ssr: false,
  head: demoHead("Are we answering in time?", "How long urgent reports waited for a reply."),
  component: ImpactPage,
});
/** Minutes, from cc_clinic_settings.urgent_minutes. A draft target for the hospital to set. */
const TARGET = 15;
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function ImpactPage() {
  const load = useServerFn(getImpact);
  const query = useQuery({
    queryKey: ["care-impact"],
    queryFn: () => load(),
    retry: false,
    staleTime: 0,
  });
  const d = query.data;
  return (
    <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-5 py-10 sm:px-6">
      <h1 className="text-3xl leading-tight sm:text-4xl">Are we answering in time?</h1>
      <p className="mt-3 text-lg text-muted-foreground">
        For the head of maternity. Totals only, no patient names.
      </p>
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
      {d && (
        <>
          <section className="mt-8 rounded-2xl bg-secondary p-6">
            <h2 className="text-xl">Typical wait on an urgent report</h2>
            <p className="mt-2 font-display text-5xl text-primary">
              {d.urgent_median_minutes === null
                ? "No reports yet"
                : `${d.urgent_median_minutes} min`}
            </p>
            <p className="mt-3 text-lg">
              {d.urgent_median_minutes === null
                ? `The target is ${TARGET} minutes.`
                : d.urgent_median_minutes <= TARGET
                  ? `Within the ${TARGET}-minute target.`
                  : `Longer than the ${TARGET}-minute target.`}
            </p>
            <p className="mt-1 text-muted-foreground">
              From report to a doctor seeing it. The middle value of{" "}
              {count(d.urgent_count, "report", "reports")}.
            </p>
          </section>
          <dl className="mt-6 divide-y divide-border border-y border-border text-lg">
            <div className="flex items-baseline justify-between gap-4 py-4">
              <dt>Visits waiting to be confirmed</dt>
              <dd className="font-semibold">{d.visits_waiting}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-4">
              <dt>Follow-ups past their date</dt>
              <dd className="font-semibold">
                {d.tasks_overdue} of {d.tasks_open}
              </dd>
            </div>
          </dl>
        </>
      )}
      <p className="mt-8">
        <Link to="/explore" className="font-semibold text-primary underline">
          Look around as someone else
        </Link>
      </p>
    </main>
  );
}
