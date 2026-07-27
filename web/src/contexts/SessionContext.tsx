'use client';

/**
 * Client-side session for the simulated BFF auth surface (project.md
 * §Authentication — auth is modeled but backed by an in-browser simulation, no
 * real backend). This is the ONE session module the whole epic consumes:
 *
 *  - `SessionProvider` wraps the app, hydrates the current user from
 *    `GET /auth/userinfo` on mount, and re-hydrates on refresh so the session
 *    survives a reload (BR4).
 *  - `useSession()` exposes `{ user, isAuthenticated, isLoading, signIn, signOut }`
 *    — the basis every later story reads for role-gating, action-hiding, and the
 *    route guard.
 *
 * Canonical location: `@/contexts/SessionContext`. `@/lib/auth/session`
 * re-exports this module so both import paths resolve to the same context.
 *
 * Session lifetime (BR4) is enforced CLIENT-SIDE: sign-in records an `expiresAt`
 * wall-clock deadline in a browser cookie, and hydration re-gates once that
 * deadline has passed. This is deliberate — a browser cookie's own max-age is
 * evaluated against real system time, which test clocks (and the "elapsed
 * session" behaviour we want to demonstrate) cannot move; comparing a stored
 * `expiresAt` against `Date.now()` can be driven deterministically.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';

import {
  getUserInfo,
  login as loginRequest,
  logout as logoutRequest,
} from '@/lib/api/endpoints';
import type { LoginRequest, User } from '@/types/api-generated';

/**
 * Simulated session lifetime — mirrors the mock BFF cookie's max-age (24h, see
 * web/src/mocks/handlers.ts). Kept as a wall-clock window so expiry can be
 * evaluated client-side against Date.now().
 */
const SESSION_LIFETIME_MS = 1000 * 60 * 60 * 24;

/** Client-readable deadline cookie holding the session's `expiresAt` (epoch ms). */
const EXPIRY_COOKIE = 'session_expires_at';

function readExpiry(): number | null {
  if (typeof document === 'undefined') return null;
  const row = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith(`${EXPIRY_COOKIE}=`));
  if (!row) return null;
  const value = Number(row.slice(EXPIRY_COOKIE.length + 1));
  return Number.isFinite(value) ? value : null;
}

function writeExpiry(expiresAt: number): void {
  if (typeof document === 'undefined') return;
  const maxAgeSeconds = Math.max(
    0,
    Math.round((expiresAt - Date.now()) / 1000),
  );
  document.cookie = `${EXPIRY_COOKIE}=${expiresAt}; path=/; max-age=${maxAgeSeconds}`;
}

function clearExpiry(): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${EXPIRY_COOKIE}=; path=/; max-age=0`;
}

export interface SessionContextValue {
  /** The authenticated user, or null when signed out. */
  user: User | null;
  /** Convenience flag — true exactly when `user` is non-null. */
  isAuthenticated: boolean;
  /** True until the first hydration from userinfo settles. */
  isLoading: boolean;
  /** Sign in with seeded credentials; resolves to the authenticated user. */
  signIn: (credentials: LoginRequest) => Promise<User>;
  /** Clear the simulated session entirely (BR5). */
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const hydrate = useCallback(async () => {
    try {
      const current = await getUserInfo();

      // Re-gate on an elapsed simulated session (BR4): if a deadline was stored
      // and has passed, fully clear the session rather than trusting the cookie.
      const expiresAt = readExpiry();
      if (expiresAt !== null && Date.now() >= expiresAt) {
        await logoutRequest().catch(() => undefined);
        clearExpiry();
        setUser(null);
        return;
      }

      setUser(current);
    } catch {
      // 401 / network failure => unauthenticated. Drop any lingering expiry
      // deadline so the client-side session state doesn't outlive the session.
      clearExpiry();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const signIn = useCallback(async (credentials: LoginRequest) => {
    const authenticated = await loginRequest(credentials);
    writeExpiry(Date.now() + SESSION_LIFETIME_MS);
    setUser(authenticated);
    return authenticated;
  }, []);

  const signOut = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      clearExpiry();
      setUser(null);
    }
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({
      user,
      isAuthenticated: user !== null,
      isLoading,
      signIn,
      signOut,
    }),
    [user, isLoading, signIn, signOut],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (context === null) {
    throw new Error('useSession must be used within a SessionProvider.');
  }
  return context;
}
