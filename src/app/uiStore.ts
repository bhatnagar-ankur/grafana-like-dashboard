/**
 * UI store — theme and demo controls.
 *
 * Theme is applied as data-theme on <html> so the token file switches in one
 * place. Persisted to localStorage only (a single scalar); dashboards and panel
 * specs go to IndexedDB in Phase 1, where migrations matter.
 */

import { create } from "zustand";
import { setFaults } from "../shared/query/queryClient";

export type Theme = "light" | "dark";
export type ForcedFault = "error" | "empty" | "slow" | null;

const THEME_KEY = "dashlight.theme";

function initialTheme(): Theme {
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function apply(theme: Theme): void {
  document.documentElement.setAttribute("data-theme", theme);
}

interface UiState {
  theme: Theme;
  forcedFault: ForcedFault;
  /** Bumped to ask the grid to auto-fit. The grid owns the viewport
   *  measurement the fit needs, so this is a request, not the fit itself —
   *  same shape as scope.tick asking panels to refetch. */
  autoFitRequest: number;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setForcedFault: (fault: ForcedFault) => void;
  requestAutoFit: () => void;
}

export const useUi = create<UiState>((set, get) => {
  const theme = initialTheme();
  apply(theme);

  return {
    theme,
    forcedFault: null,
    autoFitRequest: 0,
    setTheme: (next) => {
      apply(next);
      localStorage.setItem(THEME_KEY, next);
      set({ theme: next });
    },
    toggleTheme: () => get().setTheme(get().theme === "light" ? "dark" : "light"),
    setForcedFault: (fault) => {
      setFaults({ forced: fault });
      set({ forcedFault: fault });
    },
    requestAutoFit: () => set((s) => ({ autoFitRequest: s.autoFitRequest + 1 })),
  };
});
