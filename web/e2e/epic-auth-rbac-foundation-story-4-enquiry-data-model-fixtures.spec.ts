/**
 * Story Metadata:
 * - Route: null (non-routable — under-the-hood data model, no screen)
 * - Target File: web/src/types/enquiry.ts
 * - Page Action: create_new
 *
 * E2E spec for Epic auth-rbac-foundation, Story 4: Enquiry data model and seed fixtures.
 * This story is infrastructure-only (the Enquiry model + in-memory seed fixtures) with
 * no user-facing screen, so there is nothing to drive in a browser. All acceptance
 * criteria are verified by the Vitest integration suite.
 */
import { test } from '@playwright/test';

test.describe('Epic auth-rbac-foundation, Story 4: Enquiry data model and seed fixtures', () => {
  test('Enquiry model and seed fixtures are exercised by consuming epics', () => {
    // Non-routable data-model story (route: null); model + fixtures are verified by Vitest.
    test.fixme();
  });
});
