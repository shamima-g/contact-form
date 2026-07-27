'use client';

/**
 * Stable import path for the client-side session (project.md §Authentication).
 *
 * The canonical implementation lives at `@/contexts/SessionContext`; this barrel
 * re-exports it so existing consumers (the (app) shell layout, the sign-in page,
 * the route guard) keep importing from `@/lib/auth/session` unchanged, while the
 * context can also be mocked at its canonical path.
 */

export {
  SessionProvider,
  useSession,
  type SessionContextValue,
} from '@/contexts/SessionContext';
