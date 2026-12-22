import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { demoHead } from "@/lib/demo-head";
import { useCare } from "@/components/care/space";
import { PatientToday } from "@/components/care/PatientToday";
import { CaregiverHome } from "@/components/care/CaregiverHome";
import { ClinicianHome } from "@/components/care/ClinicianHome";
import { CoordinatorHome } from "@/components/care/CoordinatorHome";
import { FloorHome } from "@/components/care/FloorHome";

export const Route = createFileRoute("/demo/")({
  head: demoHead("Your care space", "What is happening, what to do next and who is helping."),
  component: CareHome,
});
const TITLE = {
  patient: "Today",
  caregiver: "Shared with you",
  clinician: "Who needs you first",
  coordinator: "Today at the hospital",
  admin: "What’s running today",
} as const;
function CareHome() {
  const { space } = useCare();
  // The role is known only after the private space loads, so the title is set here.
  useEffect(() => {
    document.title = `${TITLE[space.role]} — CARE Companion`;
  }, [space.role]);
  if (space.role === "patient") return <PatientToday />;
  if (space.role === "caregiver") return <CaregiverHome />;
  if (space.role === "clinician") return <ClinicianHome />;
  if (space.role === "coordinator") return <CoordinatorHome />;
  return <FloorHome />;
}
