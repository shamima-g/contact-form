/**
 * Story Metadata:
 * - Route: /inbox
 * - Target File: web/src/app/(app)/layout.tsx
 * - Page Action: create_new
 *
 * Mocking strategy:
 * - Backend calls are ALWAYS mocked — a Playwright spec never contacts a live
 *   backend. This app has NO real backend: auth is a BFF surface simulated
 *   client-side and served by the wired MSW layer (web/src/mocks/), enabled in the
 *   dev/prod server via NEXT_PUBLIC_USE_MOCK_API=true. The MSW handlers implement
 *   POST /api/auth/login (validates the seeded credentials, sets a `session` browser
 *   cookie that survives reload), GET /api/auth/userinfo (returns the session user or
 *   401), and POST /api/auth/logout (clears the cookie).
 * - So this spec drives the REAL sign-in UI with a seeded account and lets MSW answer
 *   the calls — we do NOT use page.route(), because MSW's service worker intercepts
 *   the app's fetch before it reaches the network layer (page.route() would never
 *   fire), and because that single shared handler source is what keeps the Vitest and
 *   Playwright layers from drifting.
 * - After sign-out MSW's GET /api/auth/userinfo returns 401, so however the guard
 *   re-gates (re-validating via userinfo, or reading a cleared client session) the user
 *   is sent back to /sign-in — proving no stale role leaks through (BR5), including via
 *   the browser Back button / bfcache.
 *
 * E2E spec for Epic auth-rbac-foundation, Story 2: authenticated app shell —
 * role-based nav and sign-out. Covers the playwright-tagged ACs:
 *   AC-3 sign-out clears the session and returns to sign-in;
 *   AC-4 after sign-out the browser Back button does not reveal the previous page;
 *   AC-5 after sign-out, re-entering a protected URL sends the user to sign-in.
 * Plus the epic's shared-surface accessibility baseline (NFR-base-1) on the signed-in
 * app shell.
 * These tests WILL FAIL until implemented (TDD red).
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
// Seeded identity for form-fill — served by MSW, never a real account. Relative import
// (not @/) so Playwright's runtime resolves it without alias plumbing.
import { agentUser, SEED_PASSWORD } from '../src/mocks/data/user';

import type { Page } from '@playwright/test';

/** Drive the real sign-in form as the seeded Support Agent (lands on the inbox). */
async function signInAsAgent(page: Page): Promise<void> {
  await page.goto('/sign-in');
  await page.getByLabel(/email/i).fill(agentUser.email);
  await page.getByLabel(/password/i).fill(SEED_PASSWORD);
  await page.getByRole('button', { name: /sign in/i }).click();
  // Agent lands on the inbox inside the app shell.
  await expect(page).toHaveURL(/\/inbox/);
  await expect(page.getByRole('button', { name: /sign out/i })).toBeVisible();
}

test.describe('Epic auth-rbac-foundation, Story 2: app shell nav + sign-out', () => {
  test.beforeEach(async ({ context }) => {
    await context.clearCookies();
  });

  // AC-3
  test('clicking Sign Out clears the session and returns to the sign-in page', async ({
    page,
  }) => {
    await signInAsAgent(page);

    await page.getByRole('button', { name: /sign out/i }).click();

    await expect(page).toHaveURL(/\/sign-in/);
    // Session gone: the app-shell sign-out control is no longer present.
    await expect(page.getByRole('button', { name: /sign out/i })).toBeHidden();
    await expect(page.getByRole('navigation')).toBeHidden();
    await expect(page.getByLabel(/email/i)).toBeVisible();
  });

  // AC-4
  test('after sign-out, the browser Back button does not reveal the previous page', async ({
    page,
  }) => {
    await signInAsAgent(page);

    await page.getByRole('button', { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/sign-in/);

    // Pressing Back must NOT restore the cached (bfcache) inbox — the guard re-gates.
    await page.goBack();
    await expect(page).toHaveURL(/\/sign-in/);
    await expect(page.getByRole('button', { name: /sign out/i })).toBeHidden();
    await expect(page.getByRole('navigation')).toBeHidden();
  });

  // AC-5
  test('after sign-out, re-entering a protected URL sends the user to sign-in (no role leak)', async ({
    page,
  }) => {
    await signInAsAgent(page);

    await page.getByRole('button', { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/sign-in/);

    // Re-typing the protected inbox URL directly must re-gate — the previous Agent
    // role must not leak back through (BR5).
    await page.goto('/inbox');
    await expect(page).toHaveURL(/\/sign-in/);
    await expect(page.getByRole('button', { name: /sign out/i })).toBeHidden();
    await expect(page.getByLabel(/email/i)).toBeVisible();
  });

  // NFR-base-1 — shared-surface accessibility baseline. This story introduces the
  // signed-in app shell (role-aware nav + sign-out), so the epic's real-browser axe
  // scan lives here. Scoped to WCAG 2.1 AA (axe's defaults also run best-practice
  // rules that fail outside the agreed bar). Scanned after the shell has settled.
  test('the signed-in app shell has no accessibility violations', async ({
    page,
  }) => {
    await signInAsAgent(page);

    await expect(page.getByRole('navigation')).toBeVisible();
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(violations).toEqual([]);
  });
});
