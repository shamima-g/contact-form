/**
 * Per-epic baseline — epic auth-rbac-foundation.
 *
 * Cross-story invariants for the shared auth surface Story 1 introduces and that
 * every later story in this epic consumes:
 *  - the SessionProvider / useSession context (who am I / am I signed in — the
 *    basis for all role-gating, action-hiding, and route guards), and
 *  - the role -> landing-page map (R2), reused by the sign-in redirect (this story)
 *    and by the later route guards.
 *
 * Later stories in the epic do NOT re-assert these — they cover only their own
 * delta (see testing-policy.md § Per-epic baseline).
 *
 * Per testing-policy.md § Accessibility, the epic's accessibility baseline is a
 * real-browser @axe-core/playwright scan in Story 1's Playwright spec — NOT a
 * vitest-axe assertion here (jsdom cannot see contrast / layout / focus order).
 *
 * Only the HTTP client (@/lib/api/client) is mocked; the endpoints layer and the
 * SessionProvider run for real. Imports point at real production modules and WILL
 * FAIL until implemented (TDD red).
 */
import { renderHook, waitFor } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
// Real production code under test — import failures here are the expected TDD red.
import { SessionProvider, useSession } from '@/lib/auth/session';
import { landingPathForRole } from '@/lib/auth/permissions';
import { get } from '@/lib/api/client';
// Shared, project-wide mock data — the single source both test layers draw from;
// response bodies are never hand-authored here.
import { userInfoFor } from '@/mocks/data/identity';
import { adminUser } from '@/mocks/data/user';

vi.mock('@/lib/api/client', () => ({ get: vi.fn(), post: vi.fn() }));

// The SessionProvider reaches for the Next.js navigation hooks; mock the whole
// module so they resolve in jsdom (there is no App Router runtime here).
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

const mockGet = get as ReturnType<typeof vi.fn>;

describe('Epic auth-rbac-foundation · baseline — shared auth surface', () => {
  beforeEach(() => vi.clearAllMocks());

  // Baseline invariant (R1 / BR4) — the hydration contract every page reads.
  it('SessionProvider hydrates the signed-in user from userinfo and exposes it via useSession', async () => {
    mockGet.mockResolvedValue(userInfoFor('admin'));

    const { result } = renderHook(() => useSession(), {
      wrapper: SessionProvider,
    });

    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
    expect(result.current.user?.role).toBe('admin');
    expect(result.current.user?.name).toBe(adminUser.name);
  });

  // Baseline invariant (BR4 / BR2) — the signed-out state every protected page gates on.
  it('SessionProvider exposes a signed-out state when userinfo returns 401', async () => {
    mockGet.mockRejectedValue({
      message: 'No active session.',
      statusCode: 401,
      details: ['No active session.'],
      endpoint: '/auth/userinfo',
    });

    const { result } = renderHook(() => useSession(), {
      wrapper: SessionProvider,
    });

    await waitFor(() => expect(result.current.isAuthenticated).toBe(false));
    expect(result.current.user).toBeNull();
  });

  // Baseline invariant (R2) — the role -> landing map reused by the sign-in redirect
  // and every route guard. project.md §Roles: Support Agent & Admin -> inbox;
  // Visitor -> contact form. Asserts the relationships (not brittle exact paths).
  it('maps each role to its landing page: Support Agent and Admin share the inbox while Visitor lands elsewhere', () => {
    const visitorLanding = landingPathForRole('visitor');
    const agentLanding = landingPathForRole('support_agent');
    const adminLanding = landingPathForRole('admin');

    expect(agentLanding).toBe(adminLanding);
    expect(visitorLanding).not.toBe(agentLanding);
    // Each landing target is a real in-app path.
    expect(visitorLanding).toMatch(/^\//);
    expect(agentLanding).toMatch(/^\//);
  });
});
