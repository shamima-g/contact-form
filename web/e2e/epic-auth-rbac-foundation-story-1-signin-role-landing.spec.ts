/**
 * Story Metadata:
 * - Route: /sign-in
 * - Target File: web/src/app/sign-in/page.tsx
 * - Page Action: create_new
 *
 * Mocking strategy:
 * - Backend calls are ALWAYS mocked — this spec never contacts a live backend.
 *   Layer: MSW (web/src/mocks/ is wired and enabled in dev via
 *   NEXT_PUBLIC_USE_MOCK_API=true; MockProvider starts the browser worker). The
 *   simulated BFF auth surface (POST /api/.../auth/login, GET .../auth/userinfo,
 *   POST .../auth/logout) is served entirely in-browser by
 *   web/src/mocks/handlers.ts — so we drive the REAL sign-in UI and MSW answers
 *   the calls. No page.route() interception is used or needed.
 * - Credentials are the shared seeded accounts from web/src/mocks/data/user.ts
 *   (the single source both test layers use) — plaintext local-simulation
 *   passwords only, never real accounts. The MSW login handler checks these.
 * - Implementation pattern this spec assumes (developer implements to these on
 *   cycle 1 — this is the TDD contract):
 *   - The sign-in form calls the simulated BFF through the browser
 *     (`web/src/lib/api/client.ts`), so the in-browser MSW worker intercepts it.
 *   - Email / Password inputs are label-associated (Shadcn Label `htmlFor` +
 *     Input `id`) so getByLabel resolves them; the submit control is a button
 *     named "Sign in".
 *   - Role-based landing routes: Visitor -> the contact form at `/contact`;
 *     Support Agent and Admin -> the inbox at `/inbox`. (Assertions use a
 *     tolerant path regex, but these are the canonical routes.)
 *   - Session persistence (BR4) rides the real `session` browser cookie the MSW
 *     login handler writes (survives reload); the client SessionProvider hydrates
 *     from GET /auth/userinfo on load.
 *   - Session expiry (AC-6 / BR4) is evaluated CLIENT-SIDE by comparing the
 *     session's `expiresAt` against the current wall clock (`Date.now()`), NOT
 *     solely via the browser cookie's max-age. This is what lets page.clock
 *     advance time deterministically and re-gate the next protected navigation.
 *   - `/` and every protected route redirect unauthenticated visitors to
 *     `/sign-in` (the template welcome page is replaced), and the route guard
 *     runs on every navigation / direct URL entry (BR2), not just via nav links.
 * - If the implementation diverges from these assumptions, this spec will not pass.
 *
 * E2E spec for Epic auth-rbac-foundation, Story 1: Sign-in with role-based landing.
 * playwright.config.ts's webServer boots the FRONTEND dev server only; every
 * backend response is served by the in-browser MSW mock, so no live backend is
 * contacted and no real credentials exist.
 * These tests WILL FAIL until implemented (TDD red).
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
// Shared seeded identities + local-simulation password — the SINGLE source both
// test layers consume. Relative import (not `@/`) so Playwright resolves it
// without alias plumbing. These are mock accounts only; never real credentials.
import {
  visitorUser,
  agentUser,
  adminUser,
  SEED_PASSWORD,
} from '../src/mocks/data/user';

import type { Page } from '@playwright/test';
import type { User } from '../src/types/api-generated';

const SIGN_IN = /\/sign-in/;
const CONTACT = /\/contact/;
const INBOX = /\/inbox/;

/**
 * Drive the real sign-in UI for a seeded user. MSW's login handler validates the
 * credentials and sets the simulated session cookie — no request interception here.
 */
async function signIn(page: Page, user: User): Promise<void> {
  await page.goto('/sign-in');
  // Wait for the page to settle (also gives the MSW worker time to activate)
  // before filling — never a fixed timeout.
  await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible();
  await page.getByLabel(/email/i).fill(user.email);
  await page.getByLabel(/password/i).fill(SEED_PASSWORD);
  await page.getByRole('button', { name: /sign in/i }).click();
}

test.describe('Epic auth-rbac-foundation, Story 1: Sign-in with role-based landing', () => {
  test.beforeEach(async ({ context }) => {
    await context.clearCookies();
  });

  // AC-3
  test('role-based landing: Visitor -> contact form, Agent/Admin -> inbox', async ({
    page,
    context,
  }) => {
    const cases: ReadonlyArray<{ user: User; landing: RegExp }> = [
      { user: visitorUser, landing: CONTACT },
      { user: agentUser, landing: INBOX },
      { user: adminUser, landing: INBOX },
    ];

    for (const { user, landing } of cases) {
      await context.clearCookies();
      await signIn(page, user);
      await expect(page).toHaveURL(landing);
      // Not still stranded on the sign-in page.
      await expect(page).not.toHaveURL(SIGN_IN);
    }
  });

  // AC-4
  test('a signed-in user who refreshes stays signed in and on their current page', async ({
    page,
  }) => {
    await signIn(page, agentUser);
    await expect(page).toHaveURL(INBOX);

    await page.reload();

    // Still on the same page, still authenticated (not bounced to sign-in).
    await expect(page).toHaveURL(INBOX);
    await expect(page).not.toHaveURL(SIGN_IN);
    await expect(page.getByRole('heading', { name: /sign in/i })).toBeHidden();
  });

  // AC-5
  test('while signed out, the root and a protected URL both redirect to sign-in (no welcome page)', async ({
    page,
  }) => {
    // Root: must land on sign-in, NOT the starter welcome page.
    await page.goto('/');
    await expect(page).toHaveURL(SIGN_IN);
    await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible();
    await expect(
      page.getByText(/replace this with your feature implementation/i),
    ).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Welcome' })).toBeHidden();

    // Direct deep-link to a protected route: also gated to sign-in.
    await page.goto('/inbox');
    await expect(page).toHaveURL(SIGN_IN);
    await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible();
  });

  // AC-6
  test('when the simulated session lifetime elapses, the next protected navigation re-gates to sign-in', async ({
    page,
  }) => {
    // Anchor the fake clock at "now" so login computes a realistic expiresAt,
    // then advance the browser clock past the longest plausible session
    // lifetime (the simulation uses a 24h window). page.clock makes this instant
    // and needs no test-only "short duration" in production code.
    await page.clock.install({ time: new Date() });

    await signIn(page, agentUser);
    await expect(page).toHaveURL(INBOX);

    await page.clock.fastForward(25 * 60 * 60 * 1000); // 25h — comfortably past expiry

    // Next protected navigation must re-gate.
    await page.goto('/inbox');
    await expect(page).toHaveURL(SIGN_IN);
    await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible();
  });

  // Accessibility — real-browser axe scan of the surface this story introduces,
  // scoped to the WCAG 2.1 AA tags that match NFR-base-1 (axe's defaults also run
  // best-practice rules that would fail outside the agreed bar). Scans the two
  // distinct states this story introduces: the default sign-in page and its
  // generic-error state (BR1). Not tied to a playwright-tagged AC — this is the
  // standing accessibility scan the routable spec owns.
  test('the sign-in page has no accessibility violations (default and error states)', async ({
    page,
  }) => {
    const wcagTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

    // Default state — scan after the page has settled.
    await page.goto('/sign-in');
    await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible();
    const defaultScan = await new AxeBuilder({ page })
      .withTags(wcagTags)
      .analyze();
    expect(defaultScan.violations).toEqual([]);

    // Error state — wrong password shows a single generic error (BR1); scan it too.
    await page.getByLabel(/email/i).fill(visitorUser.email);
    await page.getByLabel(/password/i).fill('wrong-password');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page).toHaveURL(SIGN_IN);
    const errorScan = await new AxeBuilder({ page })
      .withTags(wcagTags)
      .analyze();
    expect(errorScan.violations).toEqual([]);
  });
});
