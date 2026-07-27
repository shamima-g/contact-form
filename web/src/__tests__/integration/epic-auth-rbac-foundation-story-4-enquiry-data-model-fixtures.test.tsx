/**
 * Story Metadata:
 * - Route: null (infrastructure-only — no user-facing screen)
 * - Target File: web/src/mocks/data/enquiry.ts + web/src/types/api-generated.ts
 * - Page Action: create_new
 *
 * Infrastructure-only story: the Enquiry data model + in-memory seed fixtures
 * consumed by the visitor-enquiries and inbox-triage epics. There is no
 * component and no API call here — the deliverable IS the shared Enquiry model
 * (types/api-generated.ts) and its canonical seed fixtures (mocks/data/enquiry.ts).
 * These tests assert the model shape, enum coverage, and Visitor ownership of the
 * seed data directly against those modules. Nothing is mocked — there is no
 * runtime behaviour to isolate.
 *
 * These tests WILL FAIL until the Enquiry model + seed fixtures are in place
 * (TDD red).
 */
import { describe, it, expect } from 'vitest';
import {
  createEnquiry,
  seededEnquiries,
  enquiryCategories,
  enquiryStatuses,
} from '@/mocks/data/enquiry';
import { visitorUser } from '@/mocks/data/user';

import type { Enquiry } from '@/types/api-generated';

describe('Enquiry data model and seed fixtures (Epic auth-rbac-foundation, Story 4)', () => {
  // AC-1 — the Enquiry model defines the specified fields and enums.
  it('defines an Enquiry with the specified fields and enum-constrained category/status', () => {
    const enquiry = createEnquiry();

    // Required scalar fields the brief §Data Model enumerates.
    expect(enquiry.id).toEqual(expect.any(String));
    expect(enquiry.name).toEqual(expect.any(String));
    expect(enquiry.email).toEqual(expect.any(String));
    expect(enquiry.comment).toEqual(expect.any(String));
    expect(enquiry.ownerUserId).toEqual(expect.any(String));
    expect(enquiry.createdAt).toEqual(expect.any(String));
    expect(enquiry.updatedAt).toEqual(expect.any(String));

    // Optional fields are present as keys and nullable (address, replyNote).
    expect(enquiry).toHaveProperty('address');
    expect(
      enquiry.address === null || typeof enquiry.address === 'string',
    ).toBe(true);
    expect(enquiry).toHaveProperty('replyNote');
    expect(
      enquiry.replyNote === null || typeof enquiry.replyNote === 'string',
    ).toBe(true);

    // Category and status are drawn from the canonical enums.
    expect(enquiryCategories).toEqual([
      'Feedback',
      'Question',
      'General Enquiry',
    ]);
    expect(enquiryStatuses).toEqual(['New', 'In Progress', 'Resolved']);
    expect(enquiryCategories).toContain(enquiry.category);
    expect(enquiryStatuses).toContain(enquiry.status);
  });

  // AC-2 — seed fixtures cover at least one enquiry per category AND per status.
  it('seeds at least one enquiry for every category and every status', () => {
    const seededCategories = new Set(
      seededEnquiries.map((e: Enquiry) => e.category),
    );
    const seededStatuses = new Set(
      seededEnquiries.map((e: Enquiry) => e.status),
    );

    for (const category of enquiryCategories) {
      expect(seededCategories).toContain(category);
    }
    for (const status of enquiryStatuses) {
      expect(seededStatuses).toContain(status);
    }
  });

  // AC-3 — every seeded enquiry is owned by the seeded Visitor (BR6).
  it('attributes every seeded enquiry to the seeded Visitor via ownerUserId', () => {
    expect(seededEnquiries.length).toBeGreaterThan(0);
    expect(visitorUser.role).toBe('visitor');

    for (const enquiry of seededEnquiries) {
      expect(enquiry.ownerUserId).toBe(visitorUser.id);
    }
  });
});
