import { createContext, useContext } from "react";

type TrialSheetContextValue = { open: () => void };

export const TrialSheetContext = createContext<TrialSheetContextValue>({ open: () => {} });

export function useTrialSheet() {
  return useContext(TrialSheetContext);
}
