import { createFileRoute } from "@tanstack/react-router";
import { field } from "@/domain/care-foundation";
import {
  VACCINE_LABEL,
  ageLabel,
  formatDay,
  istDate,
  upcomingVisits,
  vaccineStatus,
  type CareRow,
} from "@/domain/care-view";
import { demoHead } from "@/lib/demo-head";
import { PatientOnly } from "@/components/care/PatientOnly";
import { useCare } from "@/components/care/space";
import { EmptyNote, Pill, Section, VisitItem } from "@/components/care/bits";

export const Route = createFileRoute("/demo/baby")({
  head: demoHead("Baby", "Your baby’s age, next visit, weight and vaccines."),
  component: () => (
    <PatientOnly>
      <BabyPage />
    </PatientOnly>
  ),
});

const TONE = { given: "teal", due: "coral", overdue: "coral", upcoming: "quiet" } as const;

function BabyPage() {
  const { space: s } = useCare();
  const today = s.today || istDate(new Date());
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
      {s.children.map((c) => {
        const id = field(c, "id");
        const name = field(c, "name");
        const visit = upcomingVisits(mine(s.appointments, id), today)[0];
        const weight = mine(s.baby_growth, id)[0];
        return (
          <div key={id}>
            <section className="py-5">
              <h1 className="text-3xl leading-tight sm:text-4xl">{name}</h1>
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
          </div>
        );
      })}
    </>
  );
}
