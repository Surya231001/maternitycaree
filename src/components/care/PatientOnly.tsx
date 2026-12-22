import type { ReactNode } from "react";
import { Navigate } from "@tanstack/react-router";
import { useCare } from "./space";

/** Patient tabs open only for a patient; anyone else goes to their own home screen. */
export function PatientOnly({ children }: { children: ReactNode }) {
  const { space } = useCare();
  if (space.role !== "patient") return <Navigate to="/demo" search={{}} replace />;
  return <>{children}</>;
}
