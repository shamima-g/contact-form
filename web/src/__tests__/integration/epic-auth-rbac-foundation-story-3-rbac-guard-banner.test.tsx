/**
 * Story Metadata:
 * - Route: /inbox
 * - Target File: web/src/components/auth/RouteGuard.tsx
 * - Page Action: create_new
 *
 * Tests for Epic auth-rbac-foundation, Story 3: route permission guard with an
 * in-page permission-denied banner.
 *
 * Scope: this file covers ONLY the vitest-tagged AC-2 — the banner copy. The
 * enforcement behaviours (banner shown instead of the protected content on a
 * disallowed direct visit, check runs on direct entry + refresh, no flash of
 * protected content, allowed role sees content) are AC-1/3/4/5 and live in the
 * Playwright spec.
 *
 * Assumed RouteGuard contract (drives the create_new implementation; the
 * developer implements to this on cycle 1):
 * - RouteGuard reads the current session via `useSession()` from
 *   `@/contexts/SessionContext` — the SessionProvider/role state Story 1 creates
 *   and Story 3 reuses (see story infrastructure-reuse notes). `useSession()`
 *   returns `{ user: User | null }`.
 * - Props: `allowedRoles: UserRole[]`, `pageLabel: string`, `children`.
 * - When the current user's role is NOT in `allowedRoles`, the guard renders a
 *   permission-denied banner (Shadcn `alert`, role="alert") in place of children,
 *   naming `pageLabel` in a plain-language sentence and exposing no route path or
 *   role token. The decision precedes any content paint (NFR-2).
 *
 * These tests WILL FAIL until implemented (TDD red).
 */
import { render, screen } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
// Import based on Story Metadata Target File — will fail until implemented (TDD red).
import { RouteGuard } from '@/components/auth/RouteGuard';
import { useSession } from '@/lib/auth/session';
// Project-wide identity source — the single place both layers get the userinfo
// body from (never hand-written here).
import { userInfoFor } from '@/mocks/data/identity';

// The SessionProvider/role state is Story 1's; here we mock the hook so we can
// pin the current role to a disallowed one and assert the denied render.
vi.mock('@/contexts/SessionContext', () => ({
  useSession: vi.fn(),
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
}));

// A route guard plausibly reads usePathname/useRouter; mock defensively so the
// render never throws on an unmocked Next navigation import.
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/inbox',
  useSearchParams: () => new URLSearchParams(),
}));

const mockUseSession = vi.mocked(useSession);

describe('RouteGuard permission-denied banner', () => {
  beforeEach(() => vi.clearAllMocks());

  // AC-2
  it('names the page in plain language and exposes no route or role internals', () => {
    // A signed-in Visitor is disallowed from the inbox (Agent/Admin only).
    // The guard only reads `user`; the rest of the session shape is filled so the
    // mock satisfies the full useSession() return type.
    mockUseSession.mockReturnValue({
      user: userInfoFor('visitor'),
      isAuthenticated: true,
      isLoading: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    });

    render(
      <RouteGuard allowedRoles={['support_agent', 'admin']} pageLabel="inbox">
        <p>Protected inbox content</p>
      </RouteGuard>,
    );

    const banner = screen.getByRole('alert');

    // Plain-language: names the page ("inbox") in an access-oriented sentence
    // (e.g. "You don't have access to the inbox").
    expect(banner).toHaveTextContent(/inbox/i);
    expect(banner).toHaveTextContent(/access|permission|allowed/i);

    // No internals: no raw route path, no role enum token, no "role" jargon
    // (guards against a naive dump like "Required role support_agent for /inbox").
    const copy = banner.textContent ?? '';
    expect(copy).not.toMatch(/\/inbox/);
    expect(copy).not.toMatch(/support_agent/i);
    expect(copy).not.toMatch(/\brole\b/i);

    // The banner stands in for the protected content — children are not rendered.
    expect(
      screen.queryByText('Protected inbox content'),
    ).not.toBeInTheDocument();
  });
});
