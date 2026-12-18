/**
 * Auth store.
 *
 * A client-only mock sign-in: any email/password is accepted, there is no
 * backend and no real credential check. Only the signed-in identifier is kept.
 *
 * "Remember me" chooses where it is kept: localStorage (persists across refresh
 * and browser restarts) when checked, sessionStorage (cleared when the tab
 * closes) when not. On load either is accepted. This is the single scalar the
 * theme-style persistence covers, not the IndexedDB path dashboards need.
 *
 * When a real backend arrives, this is the seam: `login` exchanges credentials
 * for a session here, and nothing else in the app has to change.
 */

import { create } from 'zustand'

const USER_KEY = 'dashlight.user'

function initialUser(): string | null {
  return localStorage.getItem(USER_KEY) ?? sessionStorage.getItem(USER_KEY)
}

interface AuthState {
  /** The signed-in identifier (email), or null when logged out. */
  user: string | null
  /**
   * Accepts any identifier (the caller validates format / non-empty). Mock only.
   * `remember` true persists across restarts (localStorage); false lasts only
   * for the tab session (sessionStorage).
   */
  login: (user: string, remember: boolean) => void
  logout: () => void
}

export const useAuth = create<AuthState>((set) => ({
  user: initialUser(),
  login: (user, remember) => {
    const store = remember ? localStorage : sessionStorage
    const other = remember ? sessionStorage : localStorage
    store.setItem(USER_KEY, user)
    other.removeItem(USER_KEY)
    set({ user })
  },
  logout: () => {
    localStorage.removeItem(USER_KEY)
    sessionStorage.removeItem(USER_KEY)
    set({ user: null })
  },
}))
