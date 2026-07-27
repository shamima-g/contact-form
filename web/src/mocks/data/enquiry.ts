/**
 * Project-wide Enquiry mock data — the single source of truth for the Enquiry
 * shape and its canonical seed fixtures, shared by the client-side data
 * simulation and BOTH test layers.
 *
 * Anchored to `Enquiry` / `EnquiryCategory` / `EnquiryStatus` in
 * src/types/api-generated.ts (generated from the OpenAPI spec).
 *
 * Import discipline: type-only imports and sibling factories both via relative
 * path — never the `@/` alias (keeps the e2e layer resolvable).
 */
import type {
  Enquiry,
  EnquiryCategory,
  EnquiryStatus,
} from '../../types/api-generated';
import { visitorUser } from './user';

/** Every category, in spec order — feeds the inbox category filter downstream. */
export const enquiryCategories: readonly EnquiryCategory[] = [
  'Feedback',
  'Question',
  'General Enquiry',
];

/** Every status, in triage order — feeds the inbox status filter downstream. */
export const enquiryStatuses: readonly EnquiryStatus[] = [
  'New',
  'In Progress',
  'Resolved',
];

let enquirySeq = 0;

/**
 * Factory for a single Enquiry with realistic canonical defaults, attributed to
 * the seeded Visitor (BR6: `ownerUserId` is always set at creation). Pass
 * `overrides` to pin category/status/owner for a specific scenario.
 */
export function createEnquiry(overrides: Partial<Enquiry> = {}): Enquiry {
  enquirySeq += 1;
  const timestamp = '2026-07-01T09:00:00.000Z';
  return {
    id: `enquiry-${enquirySeq}`,
    name: visitorUser.name,
    email: visitorUser.email,
    address: null,
    category: 'Question',
    comment:
      'I have a question about your opening hours — are you open on public holidays?',
    ownerUserId: visitorUser.id,
    status: 'New',
    replyNote: null,
    createdAt: timestamp,
    updatedAt: timestamp,
    ...overrides,
  };
}

/**
 * Canonical seed collection: at least one enquiry per category AND per status
 * (brief §Data Model), all attributed to the seeded Visitor so Visitor-scoped
 * visibility (BR6) and the inbox filters have realistic data on day one.
 */
export const seededEnquiries: readonly Enquiry[] = [
  createEnquiry({
    id: 'enquiry-feedback-new',
    category: 'Feedback',
    status: 'New',
    comment:
      'The new booking flow felt much smoother than last time — nice work.',
  }),
  createEnquiry({
    id: 'enquiry-question-inprogress',
    category: 'Question',
    status: 'In Progress',
    address: '42 Long Street, Cape Town, 8001',
    comment: 'Do you offer group discounts for parties of ten or more?',
  }),
  createEnquiry({
    id: 'enquiry-general-resolved',
    category: 'General Enquiry',
    status: 'Resolved',
    comment: 'Just wanted to confirm you received my earlier message.',
    replyNote: 'Confirmed receipt and followed up by email. Closing this out.',
    updatedAt: '2026-07-03T14:30:00.000Z',
  }),
];
