import { createFileRoute } from "@tanstack/react-router";

import { Panel, PageHeader } from "@/components/demo/kit";

export const Route = createFileRoute("/demo/patient/help")({ component: Help });

function Help() {
  return (
    <>
      <PageHeader title="Help & limits" />
      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="In an emergency">
          <p className="text-lg">
            Call{" "}
            <a href="tel:112" className="font-bold underline">
              112
            </a>{" "}
            or go to the nearest emergency department. Don't wait for a reply in the app.
          </p>
        </Panel>
        <Panel title="What this app can't do">
          <ul className="list-disc space-y-1 pl-5">
            <li>It doesn't diagnose or decide how urgent something is.</li>
            <li>It isn't watched around the clock; replies only come during staffed hours.</li>
            <li>Appointment requests aren't bookings until the hospital confirms.</li>
            <li>It is a prototype with made-up data — not for real care.</li>
          </ul>
        </Panel>
        <Panel title="Other ways to get care" className="md:col-span-2">
          <p>
            You can always phone the hospital, visit in person, or speak to your doctor or midwife
            instead of using the app. (Contact details are not configured in this prototype.)
          </p>
        </Panel>
      </div>
    </>
  );
}
