import { formatTime, clock } from "@/domain/care-view";
import { eventText } from "@/domain/day-log";
import { useCare } from "./space";
import { EmptyNote, Section } from "./bits";
import { RoleMark } from "./RoleMark";

/** The same day for everyone: what the mother, doctor, coordinator and floor manager each did, in order. */
export function DayLog({ title = "What happened today" }: { title?: string }) {
  const { space: s } = useCare();
  const mine = s.role === "patient";
  const list = s.day.log;
  return (
    <Section title={title}>
      {list.length === 0 ? (
        <EmptyNote>Nothing yet. Everything anyone does today appears here, in order.</EmptyNote>
      ) : (
        <ol className="border-l-2 border-border">
          {list.map((e) => (
            <li key={e.id} className="relative pb-5 pl-5 last:pb-0">
              <span
                aria-hidden="true"
                className="absolute top-2 -left-[7px] size-3 rounded-full bg-primary"
              />
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold">{clock(formatTime(e.at))}</span>
                <RoleMark role={e.role} />
              </p>
              <p className="mt-1">
                <span className="font-semibold">
                  {mine && e.role === "patient" ? "You" : e.actor}
                </span>
                : {eventText(e, mine)}
              </p>
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}
