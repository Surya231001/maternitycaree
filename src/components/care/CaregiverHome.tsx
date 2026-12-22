import { field } from "@/domain/care-foundation";
import {
  CAREGIVER_ACTION,
  firstName,
  formatDay,
  isShared,
  istDate,
  nextStep,
  sortSteps,
  stepsThisWeek,
  upcomingVisits,
} from "@/domain/care-view";
import { useCare } from "./space";
import { EmptyNote, Eyebrow, Section, StepItem, VisitItem } from "./bits";

/**
 * What a linked family member can see. The server sends only the categories
 * being shared right now, so a withdrawn category has no records here at all.
 */
export function CaregiverHome() {
  const { space: s } = useCare();
  const today = s.today || istDate(new Date());
  const link = s.care_links[0];
  if (!link)
    return (
      <section className="py-7">
        <h1 className="text-3xl leading-tight sm:text-4xl">Nothing is shared with you.</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          When someone shares their care with you, their visits and plan appear here.
        </p>
      </section>
    );
  const patientId = field(link, "patient_id");
  const first = firstName(field(link, "patient_name"));
  const shared = (category: string) => isShared(s.consents, patientId, s.activeId, category);
  const visits = upcomingVisits(s.appointments, today);
  const week = stepsThisWeek(s.care_steps, today);
  const weekIds = new Set(week.map((x) => field(x, "id")));
  const later = sortSteps(
    s.care_steps.filter(
      (x) =>
        !weekIds.has(field(x, "id")) &&
        ["next", "confirmed", "upcoming", "missed"].includes(field(x, "status")),
    ),
  );
  const focus = nextStep(s.care_steps);
  const nothing = !shared("visits") && !shared("care_plan") && !shared("warning_signs");
  return (
    <>
      <section className="py-7">
        <Eyebrow>
          {first}’s {field(link, "relationship")} · Shared with you
        </Eyebrow>
        <h1 className="mt-3 text-3xl leading-tight sm:text-4xl">
          Here’s how you can help {first} this week.
        </h1>
        {nothing ? (
          <p className="mt-4 text-lg text-muted-foreground">
            {first} isn’t sharing anything with you right now.
          </p>
        ) : (
          <p className="mt-4 text-lg text-muted-foreground">
            {shared("care_plan") && focus
              ? `Next for ${first}: ${field(focus, "title")}, ${formatDay(field(focus, "due_end"))}.`
              : `You see only what ${first} has chosen to share.`}
          </p>
        )}
      </section>

      <Section title="This week">
        {!shared("care_plan") ? (
          <EmptyNote>{first} isn’t sharing the care plan with you.</EmptyNote>
        ) : week.length === 0 ? (
          <EmptyNote>Nothing is due in the next seven days.</EmptyNote>
        ) : (
          <>
            {week.length > 0 && (
              <ol>
                {week.map((x) => (
                  <StepItem
                    key={field(x, "id")}
                    step={x}
                    today={today}
                    {...(CAREGIVER_ACTION[field(x, "title")]
                      ? { help: CAREGIVER_ACTION[field(x, "title")]! }
                      : {})}
                  />
                ))}
              </ol>
            )}
          </>
        )}
      </Section>

      <Section title="Visits">
        {!shared("visits") ? (
          <EmptyNote>{first} isn’t sharing visits with you.</EmptyNote>
        ) : visits.length === 0 ? (
          <EmptyNote>No visits are coming up.</EmptyNote>
        ) : (
          <ul className="divide-y divide-border">
            {visits.map((v) => (
              <VisitItem key={field(v, "id")} visit={v} />
            ))}
          </ul>
        )}
      </Section>

      <Section title="Later in the plan">
        {!shared("care_plan") ? (
          <EmptyNote>{first} isn’t sharing the care plan with you.</EmptyNote>
        ) : later.length === 0 ? (
          <EmptyNote>No later steps yet.</EmptyNote>
        ) : (
          <ol>
            {later.map((x) => (
              <StepItem
                key={field(x, "id")}
                step={x}
                today={today}
                {...(CAREGIVER_ACTION[field(x, "title")]
                  ? { help: CAREGIVER_ACTION[field(x, "title")]! }
                  : {})}
              />
            ))}
          </ol>
        )}
      </Section>

      <Section title="Warning signs">
        {!shared("warning_signs") || s.warning_signs.length === 0 ? (
          <EmptyNote>{first} isn’t sharing warning signs with you.</EmptyNote>
        ) : (
          s.warning_signs.map((a) => (
            <article
              key={field(a, "id")}
              className="rounded-2xl border border-destructive/40 bg-card p-5"
            >
              <h3 className="font-sans text-lg font-semibold">{field(a, "title")}</h3>
              <p className="mt-2 text-lg">{field(a, "body")}</p>
              <p className="mt-3 text-muted-foreground">
                Emergency numbers are under Get help at the top of the page.
              </p>
            </article>
          ))
        )}
      </Section>
    </>
  );
}
