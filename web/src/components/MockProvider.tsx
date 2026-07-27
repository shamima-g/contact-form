'use client';

import { useEffect, useState } from 'react';

let started = false;

/**
 * Starts the MSW browser worker in mock mode and, crucially, holds back
 * rendering its children until the worker is actually intercepting.
 *
 * The auth SessionProvider (a child) fires `GET /auth/userinfo` on mount to
 * hydrate the session. If that request raced ahead of the worker it would hit
 * the (non-existent) real backend and the app would wrongly settle to
 * "signed out" on every load — breaking refresh persistence. Gating children on
 * worker-ready makes hydration deterministic. Outside mock mode this renders
 * children immediately.
 */
export function MockProvider({ children }: { children: React.ReactNode }) {
  const mockEnabled = process.env.NEXT_PUBLIC_USE_MOCK_API === 'true';
  const [ready, setReady] = useState(!mockEnabled);

  useEffect(() => {
    if (!mockEnabled) return;

    let active = true;
    import('../mocks/browser')
      .then(({ worker }) => {
        if (!started) {
          started = true;
          return worker.start({ onUnhandledRequest: 'warn' });
        }
        return undefined;
      })
      .then(() => {
        if (active) setReady(true);
      });

    return () => {
      active = false;
    };
  }, [mockEnabled]);

  if (!ready) return null;

  return <>{children}</>;
}
