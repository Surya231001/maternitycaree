import { useState } from "react";
import { formatDay } from "@/domain/care-view";
import { problems } from "@/domain/ops";
import { AT, useStory } from "@/lib/story";
import { cn } from "@/lib/utils";
import { useCare } from "./space";
import { Section } from "./bits";
import { MayArrive, StatusList, TodaysVisits } from "./DayBoard";
import { DayLog } from "./DayLog";
import { HospitalResults } from "./HospitalResults";

const TABS = [
  { id: "floor", label: "Floor today" },
  { id: "visits", label: "All visits" },
  { id: "results", label: "Results" },
] as const;
/** Floor manager. Keeps doctors and theatres true for everyone, and sees whether the day and the month are working. */
export function FloorHome() {
  const { space: s } = useCare();
  const story = useStory();
  const [picked, setPicked] = useState<(typeof TABS)[number]["id"]>("floor");
  const tab = story === null ? picked : story === AT.results ? "results" : "floor";
  const count = problems(s.day).length;
  return (
    <>
      <section className="py-7">
        <h1 className="text-3xl leading-tight sm:text-4xl">
          {tab === "results" ? "How the day went" : "Doctors and theatres today"}
        </h1>
        <p className="mt-2 text-lg text-muted-foreground">{formatDay(s.day.date)}</p>
        {story === null && (
          <div
            role="tablist"
            aria-label="Floor manager views"
            className="mt-5 flex flex-wrap gap-2"
          >
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                className={cn(
                  "care-button",
                  tab === t.id ? "care-button-primary" : "care-button-quiet",
                )}
                onClick={() => setPicked(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </section>
      {tab === "floor" && (
        <>
          <Section title="Doctors and theatres">
            <p className="mb-3" role="status">
              {count === 0
                ? "No visits are affected right now."
                : `${count} ${count === 1 ? "visit is" : "visits are"} affected. The care coordinator can already see ${count === 1 ? "it" : "them"}.`}
            </p>
            <StatusList />
          </Section>
          {story === null && (
            <>
              <MayArrive />
              <DayLog />
            </>
          )}
        </>
      )}
      {tab === "visits" && <TodaysVisits />}
      {tab === "results" && <HospitalResults guided={story !== null} />}
    </>
  );
}
