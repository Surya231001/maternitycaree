import { createFileRoute } from "@tanstack/react-router";

import { IncidentList } from "@/components/demo/IncidentList";
import { PageHeader } from "@/components/demo/kit";
import { demoHead } from "@/lib/demo-head";

export const Route = createFileRoute("/demo/care/incidents")({
  head: demoHead("Incidents", "Sharing concerns and bereavement reviews."),
  component: Incidents,
});

function Incidents() {
  return (
    <>
      <PageHeader
        title="Sharing & bereavement incidents"
        intro="Holds apply immediately. Lifting a hold or revoking access needs a different authorized person than the reporter or proposer. Nothing is sent to families and nothing is deleted."
      />
      <IncidentList />
    </>
  );
}
