import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { field } from "@/domain/care-foundation";
import {
  VACCINE_LABEL,
  ageLabel,
  formatDateTime,
  formatDay,
  istDate,
  upcomingVisits,
  vaccineStatus,
  type CareRow,
} from "@/domain/care-view";
import { demoHead } from "@/lib/demo-head";
import { PatientOnly } from "@/components/care/PatientOnly";
import { SAVE_ERROR, useCare } from "@/components/care/space";
import { EmptyNote, Eyebrow, Pill, Section, VisitItem } from "@/components/care/bits";

export const Route = createFileRoute("/demo/baby")({
  head: demoHead("Baby", "Your baby’s age, next visit, weight, vaccines and milestones."),
  component: () => (
    <PatientOnly>
      <BabyPage />
    </PatientOnly>
  ),
});

const TONE = { given: "teal", due: "coral", overdue: "coral", upcoming: "quiet" } as const;

function BabyPage() {
  const { space: s, change, saving } = useCare();
  const today = s.today || istDate(new Date());
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");
  const run = async (input: Parameters<typeof change>[0], done: string) => {
    setNotice("");
    setProblem("");
    try {
      await change(input);
      setNotice(done);
    } catch {
      setProblem(SAVE_ERROR);
    }
  };
  if (s.children.length === 0)
    return (
      <section className="py-7">
        <h1 className="text-3xl">Baby</h1>
        <div className="mt-4">
          <EmptyNote>Your baby’s record appears here after the birth is recorded.</EmptyNote>
        </div>
      </section>
    );
  const mine = (rows: CareRow[], id: string) => rows.filter((r) => field(r, "child_id") === id);
  return (
    <>
      <p role="status" className="min-h-6 pt-4 font-semibold text-primary">
        {notice}
      </p>
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
      {s.children.map((c) => {
        const id = field(c, "id");
        const name = field(c, "name");
        const visit = upcomingVisits(mine(s.appointments, id), today)[0];
        const weight = mine(s.baby_growth, id)[0];
        const feeds = mine(s.baby_feeds, id);
        const todays = feeds.filter((f) => istDate(field(f, "logged_at")) === today);
        const count = (kind: string) => todays.filter((f) => field(f, "feed_type") === kind).length;
        const seen = mine(s.milestones_seen, id);
        return (
          <div key={id}>
            <section className="py-5">
              <Eyebrow>Baby</Eyebrow>
              <h1 className="mt-3 text-3xl leading-tight sm:text-4xl">{name}</h1>
              <p className="mt-2 text-xl">{ageLabel(field(c, "birth_date"), today)}</p>
              <p className="mt-1 text-muted-foreground">Born {formatDay(field(c, "birth_date"))}</p>
            </section>
            <Section title="Next visit">
              {visit ? (
                <ul>
                  <VisitItem visit={visit} who={name} />
                </ul>
              ) : (
                <EmptyNote>No visit is planned yet. You can ask for one in Plan.</EmptyNote>
              )}
            </Section>
            <Section title="Latest weight">
              {weight ? (
                <p className="text-lg">
                  <span className="font-semibold">{String(weight["weight_kg"])} kg</span> · measured{" "}
                  {formatDay(field(weight, "measured_on"))} · {field(weight, "source")}
                </p>
              ) : (
                <EmptyNote>No weight has been recorded yet.</EmptyNote>
              )}
            </Section>
            <Section title="Feeds and wet nappies">
              <p className="text-lg">
                Today: {count("feed")} {count("feed") === 1 ? "feed" : "feeds"} ·{" "}
                {count("wet nappy")} wet {count("wet nappy") === 1 ? "nappy" : "nappies"}
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                <button
                  className="care-button care-button-primary"
                  disabled={saving}
                  onClick={() =>
                    run(
                      {
                        action: "log_feed",
                        request_key: crypto.randomUUID(),
                        child_id: id,
                        kind: "feed",
                      },
                      "Feed added.",
                    )
                  }
                >
                  Add a feed
                </button>
                <button
                  className="care-button care-button-quiet"
                  disabled={saving}
                  onClick={() =>
                    run(
                      {
                        action: "log_feed",
                        request_key: crypto.randomUUID(),
                        child_id: id,
                        kind: "wet_nappy",
                      },
                      "Wet nappy added.",
                    )
                  }
                >
                  Add a wet nappy
                </button>
              </div>
              {feeds.length > 0 && (
                <ul className="mt-4 divide-y divide-border">
                  {feeds.slice(0, 6).map((f) => (
                    <li key={field(f, "id")} className="py-2">
                      {field(f, "feed_type") === "feed" ? "Feed" : "Wet nappy"}
                      <span className="text-muted-foreground">
                        {" "}
                        · {formatDateTime(field(f, "logged_at"))}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
            <Section title="Vaccines">
              <p className="text-muted-foreground">{field(s.clinic, "vaccine_label")}</p>
              <ul className="mt-3 divide-y divide-border">
                {mine(s.baby_vaccines, id).map((v) => {
                  const status = vaccineStatus(v, today);
                  return (
                    <li
                      key={field(v, "code")}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3"
                    >
                      <span className="min-w-0">
                        <span className="font-semibold">{field(v, "code")}</span>
                        <span className="block text-muted-foreground">
                          {status === "given"
                            ? `Given ${formatDay(field(v, "given_on"))} · ${field(v, "source")}`
                            : field(v, "due_start") === field(v, "due_end")
                              ? `Due ${formatDay(field(v, "due_start"))}`
                              : `Due ${formatDay(field(v, "due_start"))} to ${formatDay(field(v, "due_end"))}`}
                          {v["where_applicable"] === true ? " · where applicable" : ""}
                        </span>
                      </span>
                      <Pill tone={TONE[status]}>{VACCINE_LABEL[status]}</Pill>
                    </li>
                  );
                })}
              </ul>
            </Section>
            <Section title="Milestones">
              <p className="text-muted-foreground">{field(s.clinic, "milestone_label")}</p>
              <ul className="mt-3 divide-y divide-border">
                {s.milestones.map((m) => {
                  const hit = seen.find((o) => field(o, "milestone") === field(m, "id"));
                  return (
                    <li
                      key={field(m, "id")}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3"
                    >
                      <span className="min-w-0">
                        <span className="text-muted-foreground">
                          Around {String(m["age_months"])} months:{" "}
                        </span>
                        {field(m, "description")}
                      </span>
                      {hit ? (
                        <Pill>Seen {formatDay(field(hit, "observed_on"))}</Pill>
                      ) : (
                        <button
                          className="care-button care-button-quiet"
                          disabled={saving}
                          aria-label={`Mark as seen: ${field(m, "description")}`}
                          onClick={() =>
                            run(
                              {
                                action: "mark_milestone",
                                child_id: id,
                                milestone: field(m, "id"),
                              },
                              "Milestone marked as seen.",
                            )
                          }
                        >
                          Mark as seen
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Section>
          </div>
        );
      })}
    </>
  );
}
