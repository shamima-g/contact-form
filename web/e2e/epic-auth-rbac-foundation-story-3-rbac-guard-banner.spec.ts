/**
 * Story Metadata:
 * - Route: /inbox
 * - Target File: web/src/components/auth/RouteGuard.tsx
 * - Page Action: create_new
 *
 * Mocking strategy:
 * - There is NO external backend to mock. Per project.md §Authentication and the
 *   epic brief, auth is a modeled BFF surface (login / userinfo / logout +
 *   cookie-session shape) backed by a CLIENT-SIDE SIMULATION — an in-memory store
 *   plus Next.js route handlers — served by the SAME dev server Playwright's
 *   `webServer` boots. So this spec contacts no live backend (there is none) and
 *   uses no real credentials: it drives the app's real sign-in UI with the seeded
 *   accounts from `src/mocks/data/user`, and the app's own simulation authenticates.
 *   This is why there is no `page.route()` / MSW interception here — intercepting the
 *   app's own route handlers would be mocking the code under test.
 * - Implementation pattern this assumes:
 *   - A `/sign-in` page (Story 1) with Email + Password fields and a "Sign In" button,
 *     redirecting Visitors away from /sign-in on success (Visitor → contact form,
 *     Agent/Admin → inbox).
 *   - An authenticated app shell (Story 2, the (app) route group) that renders a
 *     `role="navigation"` region around every signed-in page, including /inbox.
 *   - The RouteGuard renders an in-page permission-denied banner (Shadcn `alert`,
 *     `role="alert"`) IN PLACE OF the protected inbox content when a signed-in role
 *     lacks access — same URL, inside the app shell, never a separate error page —
 *     and resolves before protected content paints (BR2/BR3, NFR-2).
 *   - The inbox page renders its content under a `role="heading"` named "Inbox";
 *     the denied banner never renders that heading (it replaces the content).
 *   - Session persists across a reload (BR4), so the guard re-runs on refresh rather
 *     than bouncing the user to /sign-in.
 * - If the implementation diverges from these assumptions, this spec will not pass.
 *
 * E2E spec for Epic auth-rbac-foundation, Story 3: Route permission guard with
 * in-page permission-denied banner.
 * playwright.config.ts's webServer boots the FRONTEND dev server, which also serves
 * the client-side auth simulation — no live backend is contacted and no real
 * credentials are needed.
 * These tests WILL FAIL until implemented (TDD red).
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
// Seeded accounts — the single project-wide source both test layers share. Auth is
// simulated client-side, so these drive the REAL sign-in UI (never real accounts).
import {
  visitorUser,
  agentUser,
  adminUser,
  SEED_PASSWORD,
} from '../src/mocks/data/user';

import type { Page } from '@playwright/test';
import type { User } from '../src/types/api-generated';

/**
 * Sign in through the real UI with a seeded account and wait for the post-login
 * redirect to complete (leaving /sign-in). The app's client-side simulation handles
 * authentication — nothing external is contacted.
 */
async function signInAs(page: Page, user: User): Promise<void> {
  await page.goto('/sign-in');
  await page.getByLabel(/email/i).fill(user.email);
  await page.getByLabel(/password/i).fill(SEED_PASSWORD);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page).not.toHaveURL(/\/sign-in/);
}

test.describe('Epic auth-rbac-foundation, Story 3: Route permission guard + banner', () => {
  test.beforeEach(async ({ context }) => {
    await context.clearCookies();
  });

  // AC-1
  test('Visitor opening the off-limits inbox directly sees the banner inside the app shell, not an error page', async ({
    page,
  }) => {
    await signInAs(page, visitorUser);

    await page.goto('/inbox');

    // In-page permission-denied banner rendered in place of the protected content...
    const banner = page.getByRole('alert');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText(/inbox/i);
    await expect(banner).toContainText(/access|permission/i);

    // ...while staying oriented within the app shell (not a separate error page):
    // same URL, app-shell navigation still present.
    await expect(page).toHaveURL(/\/inbox$/);
    await expect(page.getByRole('navigation')).toBeVisible();
  });

  // AC-3
  test('the role check applies on direct URL entry and again on refresh', async ({
    page,
  }) => {
    await signInAs(page, visitorUser);

    // Direct URL entry (not reached via a nav link) is enough to trigger the guard.
    await page.goto('/inbox');
    await expect(page.getByRole('alert')).toBeVisible();

    // Refreshing re-runs the guard: the session persists (BR4) so the user is NOT
    // bounced to /sign-in — they are re-gated in place with the banner.
    await page.reload();
    await expect(page).toHaveURL(/\/inbox$/);
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByRole('heading', { name: /inbox/i })).toHaveCount(0);
  });

  // AC-4
  test('protected inbox content is never rendered for the disallowed Visitor role', async ({
    page,
  }) => {
    await signInAs(page, visitorUser);

    await page.goto('/inbox');

    // The guard decision precedes any content paint (NFR-2): the protected inbox
    // content marker is absent while the denied banner is shown — no flash of
    // unauthorized content.
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByRole('heading', { name: /inbox/i })).toHaveCount(0);
  });

  // AC-5 — both roles the RBAC matrix allows into the inbox (Support Agent, Admin)
  // see the content and no banner.
  test('an allowed role (Agent or Admin) opening the inbox sees the inbox content, not the banner', async ({
    page,
    context,
  }) => {
    for (const user of [agentUser, adminUser]) {
      await context.clearCookies();
      await signInAs(page, user);

      await page.goto('/inbox');

      await expect(page.getByRole('heading', { name: /inbox/i })).toBeVisible();
      await expect(page.getByRole('alert')).toHaveCount(0);
    }
  });

  // Accessibility (NFR-base-1) — real-browser axe scan of the distinct new state this
  // story introduces: the permission-denied banner. Scoped to WCAG 2.1 AA to match the
  // agreed bar (axe's default best-practice rules are out of scope). Scan only after
  // the banner has settled.
  test('the permission-denied banner state has no accessibility violations', async ({
    page,
  }) => {
    await signInAs(page, visitorUser);
    await page.goto('/inbox');
    await expect(page.getByRole('alert')).toBeVisible();

    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(violations).toEqual([]);
  });
});
