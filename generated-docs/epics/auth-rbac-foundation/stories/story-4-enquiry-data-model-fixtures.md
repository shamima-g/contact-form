# Story 4 — Enquiry data model and seed fixtures

- **Slug:** story-4-enquiry-data-model-fixtures
- **Requirement IDs:** R6, BR6
- **Roles:** Visitor, Support Agent, Admin
- **Route:** null
- **Target file:** web/src/types/enquiry.ts
- **Page action:** create_new
- **Infrastructure-only:** true

## Plain summary

Sets up the shared enquiry record and a set of realistic sample enquiries — covering every category and every status, all owned by the seeded Visitor — so the contact-form and inbox epics have data to work with from day one.

## Summary

Defines the Enquiry data model (fields Name, Email, optional Address, Category [Feedback/Question/General Enquiry], Comment, owner, status [New/In Progress/Resolved], reply note, timestamps) and provides in-memory seed fixtures spanning all categories and statuses, each attributed to the seeded Visitor via ownerUserId. Under-the-hood foundation consumed by the visitor-enquiries and inbox-triage epics; no user-facing screen of its own.

## Acceptance criteria

- **AC-1** (vitest): The Enquiry model defines the fields and enums specified in the brief (Name, Email, optional Address, Category, Comment, owner, status, reply note, timestamps).
- **AC-2** (vitest): Seed fixtures include at least one enquiry per category and at least one per status.
- **AC-3** (vitest): Every seeded enquiry has an ownerUserId set, attributed to the seeded Visitor user.

## Manual test checklist

_(none — under-the-hood, verified by the automated tests above)_

## Infrastructure reuse notes

- The Enquiry entity + seed fixtures are project-wide — later epics import from `web/src/mocks/data/` (entity factories) and this model, never re-declaring them.
- Status enum New → In Progress → Resolved is the canonical lifecycle for inbox-triage.
