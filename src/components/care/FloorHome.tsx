import { formatDay } from "@/domain/care-view";
import { problems } from "@/domain/ops";
import { useCare } from "./space";
import { Section } from "./bits";
import { MayArrive, StatusList, TodaysVisits } from "./DayBoard";

/** Floor and operations manager. Keeps the hospital's day true; the care team acts on it. */
export function FloorHome() {
  const { space: s } = useCare();
  const count = problems(s.day).length;
  return (
    <>
      <section className="py-7">
        <h1 className="text-3xl leading-tight sm:text-4xl">What’s running today</h1>
        <p className="mt-3 text-lg text-muted-foreground">
          {formatDay(s.day.date)}. Change a line and the care team sees which visits it affects.
        </p>
        <p className="mt-3 text-lg font-semibold" role="status">
          {count === 0
            ? "No visits are affected right now."
            : `${count} ${count === 1 ? "visit needs" : "visits need"} the care team right now.`}
        </p>
      </section>
      <MayArrive />
      <Section title="Check-up rooms, doctors and theatres">
        <StatusList />
      </Section>
      <TodaysVisits />
    </>
  );
}
