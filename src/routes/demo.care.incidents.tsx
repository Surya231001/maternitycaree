import { createFileRoute } from "@tanstack/react-router";

import { IncidentList } from "@/components/demo/IncidentList";
import { Gated, PageHeader } from "@/components/demo/kit";

export const Route = createFileRoute("/demo/care/incidents")({ component: Incidents });

function Incidents() {
  return (
    <>
      <PageHeader
        title="Sharing & bereavement incidents"
        intro="Holds apply immediately. Lifting a hold or revoking access needs a different authorized person than the reporter or proposer."
      />
      <div className="mb-4">
        <Gated>
          Family communications and retention rules await governance approval; nothing is sent and
          nothing is deleted.
        </Gated>
      </div>
      <IncidentList />
    </>
  );
}
