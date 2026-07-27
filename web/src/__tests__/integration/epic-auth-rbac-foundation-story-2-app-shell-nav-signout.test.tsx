/**
 * Story Metadata:
 * - Route: /inbox
 * - Target File: web/src/app/(app)/layout.tsx
 * - Page Action: create_new
 *
 * Tests for Epic auth-rbac-foundation, Story 2: the authenticated app shell's
 * role-aware navigation and sign-out control.
 *
 * Only the vitest-tagged ACs are encoded here:
 *   - AC-1 (role-aware nav): a Visitor sees NO inbox navigation; a Support Agent
 *     or Admin does.
 *   - AC-2 (sign-out): a sign-out control is visible for every signed-in role.
 * AC-3/4/5 (sign-out clears session, browser-Back / re-entry re-gating) are
 * behaviour-in-the-browser and live in the Playwright spec, not here.
 *
 * Test-surface assumptions (this is the contract the developer implements to):
 *   - The (app) route-group layout is a synchronously-renderable component that
 *     takes `{ children }` and renders the shell nav + sign-out around them.
 *   - It CONSUMES the session from the Story-1 SessionProvider (mounted in the
 *     ROOT layout) — it does not mount its own. So the test wraps it in the real
 *     SessionProvider, which hydrates the signed-in role by calling the userinfo
 *     endpoint through `@/lib/api/client` — the ONLY thing mocked here.
 *   - SessionProvider / useSession live at `@/lib/auth/session-context` (Story 1's
 *     `web/src/lib/auth/` SessionContext). If Story 1 landed a different path,
 *     reconcile this import to it — do not add a second provider.
 *
 * These tests WILL FAIL until the layout (and Story 1's SessionProvider) exist
 * (TDD red).
 */
import { render, screen } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';

// Code under test — the app shell layout (TDD red until implemented).
import AppLayout from '@/app/(app)/layout';
// Real session provider from Story 1 — supplies the signed-in role the shell reads.
import { SessionProvider } from '@/lib/auth/session';
// The ONLY mocked boundary: the HTTP client the SessionProvider hydrates through.
import { get } from '@/lib/api/client';
// Project-wide identity source — the single place both test layers get the
// authenticated-user (userinfo) body from. Never inline a userinfo shape here.
import { userInfoFor } from '@/mocks/data/identity';
// The three roles this app supports, from the project-wide user mock data.
import { userRoles } from '@/mocks/data/user';
import type { UserRole } from '@/types/api-generated';

vi.mock('@/lib/api/client', () => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
}));

// Framework-boundary mock (not the code under test): the app-router hooks the
// shell / sign-out control use to navigate have no provider in jsdom.
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/inbox',
  redirect: vi.fn(),
}));

const mockGet = get as ReturnType<typeof vi.fn>;

/**
 * Render the app shell as a given signed-in role: the SessionProvider hydrates
 * from the mocked userinfo endpoint, so the shell reads the real role off real
 * session state.
 */
function renderShellAs(role: UserRole) {
  mockGet.mockImplementation((path: string) => {
    if (typeof path === 'string' && path.includes('/auth/userinfo')) {
      return Promise.resolve(userInfoFor(role));
    }
    return Promise.reject(new Error(`unexpected GET ${String(path)}`));
  });

  return render(
    <SessionProvider>
      <AppLayout>
        <div>Protected page content</div>
      </AppLayout>
    </SessionProvider>,
  );
}

describe('App shell — role-aware nav and sign-out (Epic auth-rbac-foundation, Story 2)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // AC-1
  it('shows inbox navigation only for roles allowed into the inbox', async () => {
    // Visitor: the shell renders (sign-out proves it), but NO inbox navigation.
    const visitor = renderShellAs('visitor');
    expect(
      await screen.findByRole('button', { name: /sign ?out/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /inbox/i }),
    ).not.toBeInTheDocument();
    visitor.unmount();

    // Support Agent: inbox navigation is present.
    const agent = renderShellAs('support_agent');
    expect(
      await screen.findByRole('link', { name: /inbox/i }),
    ).toBeInTheDocument();
    agent.unmount();

    // Admin: inbox navigation is present.
    renderShellAs('admin');
    expect(
      await screen.findByRole('link', { name: /inbox/i }),
    ).toBeInTheDocument();
  });

  // AC-2
  it('shows a sign-out control for every signed-in role', async () => {
    for (const role of userRoles) {
      const { unmount } = renderShellAs(role);
      expect(
        await screen.findByRole('button', { name: /sign ?out/i }),
      ).toBeInTheDocument();
      unmount();
    }
  });
});
