import { createFileRoute } from "@tanstack/react-router";
import { demoHead } from "@/lib/demo-head";
import { useCare } from "@/components/care/space";
import { PatientToday } from "@/components/care/PatientToday";
import { CaregiverHome } from "@/components/care/CaregiverHome";
import { StaffFoundation } from "@/components/care/StaffFoundation";

export const Route = createFileRoute("/demo/")({
  head: demoHead("Today", "What is happening, what to do next and who is helping."),
  component: CareHome,
});
function CareHome() {
  const { space } = useCare();
  if (space.role === "patient") return <PatientToday />;
  if (space.role === "caregiver") return <CaregiverHome />;
  return <StaffFoundation />;
}
