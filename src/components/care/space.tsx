import { createContext, useContext } from "react";
import type { CareSpace, CareWrite } from "@/domain/care-foundation";

type CareContextValue = {
  space: CareSpace;
  /** Saves one patient change and refreshes every screen from the stored records. */
  change: (input: CareWrite) => Promise<CareSpace>;
  saving: boolean;
};
export const CareContext = createContext<CareContextValue | null>(null);
export function useCare() {
  const value = useContext(CareContext);
  if (!value) throw new Error("Care space is not open");
  return value;
}
export const SAVE_ERROR = "We couldn’t save this. Please try again.";
