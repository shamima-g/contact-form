/**
 * Story Metadata:
 * - Route: /sign-in
 * - Target File: web/src/app/sign-in/page.tsx
 * - Page Action: create_new
 *
 * Epic auth-rbac-foundation · Story 1 — Sign-in with role-based landing.
 *
 * Vitest coverage for the two vitest-tagged acceptance criteria:
 *  - AC-1: the sign-in page shows email + password fields and a sign-in button.
 *  - AC-2: wrong credentials show a single GENERIC error that never reveals whether
 *          the email exists (BR1), and the user stays on the sign-in page.
 *
 * AC-3 (role-based redirect), AC-4 (refresh persistence), AC-5 (unauth gating),
 * and AC-6 (session expiry) are browser + mocked-backend round-trip behaviour and
 * are covered in the Playwright spec, not here.
 *
 * Only the HTTP client (@/lib/api/client) is mocked; the endpoints layer and the
 * SessionProvider run for real. Imports point at real production modules and WILL
 * FAIL until implemented (TDD red).
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach } from 'vitest';
// Real production code under test — import failures here are the expected TDD red.
import SignInPage from '@/app/sign-in/page';
import { SessionProvider } from '@/lib/auth/session';
import { get, post } from '@/lib/api/client';

vi.mock('@/lib/api/client', () => ({ get: vi.fn(), post: vi.fn() }));

// The sign-in page and the SessionProvider reach for the Next.js navigation hooks;
// mock the whole module so they resolve in jsdom (there is no App Router runtime).
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/sign-in',
  useSearchParams: () => new URLSearchParams(),
}));

const mockGet = get as ReturnType<typeof vi.fn>;
const mockPost = post as ReturnType<typeof vi.fn>;

/**
 * Render the sign-in page inside the real SessionProvider. A visitor on /sign-in is
 * unauthenticated, so userinfo hydration returns 401 — the provider settles to a
 * signed-out state and renders the form.
 */
function renderSignIn(): void {
  mockGet.mockRejectedValue({
    message: 'No active session.',
    statusCode: 401,
    details: ['No active session.'],
    endpoint: '/auth/userinfo',
  });
  render(
    <SessionProvider>
      <SignInPage />
    </SessionProvider>,
  );
}

describe('Epic auth-rbac-foundation · Story 1 — sign-in page', () => {
  beforeEach(() => vi.clearAllMocks());

  // AC-1
  it('renders email and password fields and a sign-in button', async () => {
    renderSignIn();

    expect(await screen.findByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /sign in/i }),
    ).toBeInTheDocument();
  });

  // AC-2
  it('shows a single generic error on wrong credentials without revealing whether the email exists, and keeps the user on sign-in', async () => {
    // The simulated BFF login rejects wrong credentials with a 401; BR1 mandates the
    // UI collapse every failure into ONE generic message.
    mockPost.mockRejectedValue({
      message: 'Invalid email or password.',
      statusCode: 401,
      details: ['Invalid email or password.'],
      endpoint: '/auth/login',
    });
    const user = userEvent.setup();
    renderSignIn();

    const wrongEmail = 'nobody@example.com';
    await user.type(await screen.findByLabelText(/email/i), wrongEmail);
    await user.type(screen.getByLabelText(/password/i), 'WrongPass123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    // A single, non-empty error surfaces...
    const alerts = await screen.findAllByRole('alert');
    expect(alerts).toHaveLength(1);
    const [error] = alerts;
    expect(error).toHaveTextContent(/\S/);

    // ...that never discloses whether the account exists (BR1): it must not echo the
    // typed address or hint at (non-)existence.
    expect(error).not.toHaveTextContent(wrongEmail);
    expect(error).not.toHaveTextContent(
      /not found|no account|does ?n.?t exist|unregistered|unknown (?:user|email)|no such (?:user|account)|already registered/i,
    );

    // ...and the user stays on the sign-in form (no redirect away).
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /sign in/i }),
    ).toBeInTheDocument();
  });
});
