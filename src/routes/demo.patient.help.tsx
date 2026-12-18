import { demoHead } from "@/lib/demo-head";
import { createFileRoute } from "@tanstack/react-router";

import { Panel, PageHeader } from "@/components/demo/kit";

export const Route = createFileRoute("/demo/patient/help")({
  head: demoHead(
    "Help and limits",
    "Emergency number, what the app cannot do and other ways to get care.",
  ),
  component: Help,
});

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
            <li>It isn't watched around the clock, so don't wait for a reply.</li>
            <li>Appointment requests aren't bookings until they are confirmed.</li>
          </ul>
        </Panel>
        <Panel title="Other ways to get care" className="md:col-span-2">
          <p>
            You can always phone the hospital, visit in person, or speak to your doctor or nurse
            instead of using the app.
          </p>
          <dl className="mt-4 max-w-md rounded-lg border border-border p-4">
            <dt className="font-semibold">Sample hospital front desk (synthetic)</dt>
            <dd className="mt-2 text-sm">Phone: 00000 00000 (sample number, not a real line)</dd>
            <dd className="text-sm">Counter: Outpatient block, ground floor (sample)</dd>
            <dd className="text-sm">Open: Monday to Saturday, 9:00 to 17:00 (sample hours)</dd>
          </dl>
        </Panel>
      </div>
    </>
  );
}
