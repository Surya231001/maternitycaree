import { useState } from "react";
import { DANGER_SIGNS, clock } from "@/domain/ops";
import { formatDay } from "@/domain/care-view";
import { useCare } from "./space";
import { ActionDialog, type ActionSpec } from "./ActionDialog";

/** Her visit today: still on, moved, or a choice of new times. She chooses; nobody assigns. */
export function DayVisitCard({ guided }: { guided: boolean }) {
  const { space: s, change, saving } = useCare();
  const [failed, setFailed] = useState("");
  const [spec, setSpec] = useState<ActionSpec | null>(null);
  const v = s.day.visits[0];
  if (!v) return null;
  const doctor = (id: string) => s.day.status.find((x) => x.id === id)?.name ?? "your doctor";
  const choose = async (doctor_id: string, time: string) => {
    setFailed("");
    try {
      await change({ action: "day_settle", id: v.id, doctor_id, time });
      window.scrollTo({ top: 0 });
    } catch {
      setFailed("That time may be gone. Try the other one, or your care team will call you.");
    }
  };
  const cancel: ActionSpec = {
    title: "Can’t come today?",
    description: "Your care team will offer you new times.",
    submit: "Tell my care team",
    fields: [
      {
        name: "text",
        label: "What’s the problem?",
        type: "select",
        required: true,
        options: [
          "I can’t get there",
          "I’m not well",
          "The time doesn’t suit me",
          "Something else",
        ].map((value) => ({ value, label: value })),
      },
    ],
    run: (x) => change({ action: "day_cancel", id: v.id, text: x["text"] ?? "" }),
  };
  return (
    <div className="mt-5 rounded-2xl border border-border bg-card p-5">
      {v.state === "offered" ? (
        <>
          <h2 className="text-2xl">Your {clock(v.time)} visit needs a new time</h2>
          <p className="mt-2 text-lg">{v.reason}. Which time suits you?</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {v.offers.map((o) => (
              <button
                key={o.doctor_id + o.time}
                className="care-button care-button-primary min-h-14 text-lg"
                disabled={saving}
                onClick={() => void choose(o.doctor_id, o.time)}
              >
                {clock(o.time)}, {doctor(o.doctor_id)}
              </button>
            ))}
          </div>
        </>
      ) : v.state === "cancelled" ? (
        <>
          <h2 className="text-2xl">Your visit today is cancelled</h2>
          <p className="mt-2 text-lg">Your care team will offer you new times here.</p>
        </>
      ) : ["asked", "come_now", "can_wait"].includes(v.state) ? (
        <>
          <h2 className="text-2xl">A doctor is deciding when to see you</h2>
          <p className="mt-2 text-lg">
            Your care team will call you shortly. Keep your phone near.
          </p>
        </>
      ) : v.state === "coming" ? (
        <>
          <h2 className="text-2xl">Please come in now</h2>
          <p className="mt-2 text-lg">The front desk is expecting you.</p>
        </>
      ) : v.state === "later" ? (
        <>
          <h2 className="text-2xl">Your visit is now on {formatDay(v.later_on ?? "")}</h2>
          <p className="mt-2 text-lg">Your care team will call you with the time.</p>
        </>
      ) : (
        <>
          <h2 className="text-2xl">
            {v.state === "moved" ? "Your new time is" : "Your visit today is at"} {clock(v.time)}
          </h2>
          <p className="mt-2 text-lg">With {doctor(v.doctor_id)}.</p>
          {!guided && v.state !== "arrived" && (
            <button
              className="mt-2 min-h-11 font-semibold text-primary underline"
              onClick={() => setSpec(cancel)}
            >
              I can’t come
            </button>
          )}
        </>
      )}
      {!guided && !["booked", "arrived"].includes(v.state) && (
        <p className="mt-4">{DANGER_SIGNS}</p>
      )}
      {failed && (
        <p role="alert" className="mt-3 text-destructive">
          {failed}
        </p>
      )}
      <ActionDialog spec={spec} onClose={() => setSpec(null)} />
    </div>
  );
}
