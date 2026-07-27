# Epic: Triage Inbox (Support Agent & Admin)

**Slug:** `inbox-triage`

Inherits roles, auth, data source, compliance, and styling from project.md.

Depends on `auth-rbac-foundation` — sign-in, roles/RBAC shell, and the `Enquiry` data model + seed fixtures are defined there and inherited here without repeating them.

---

## Goal

A Support Agent or Admin works all enquiries from a sortable, filterable, paginated inbox, moves each through New → In Progress → Resolved (resolving needs a reply note, and Resolved is final), and an Admin can delete an enquiry after confirming.

---

## Data Model

No new entities. This epic reads and mutates the `Enquiry` record defined in `auth-rbac-foundation`'s brief (`generated-docs/epics/auth-rbac-foundation/brief.md`):

| Field | Type | Relevant to this epic |
|---|---|---|
| `id` | string | row identity, sort stability |
| `name` | string | inbox column, sortable |
| `email` | string | inbox column |
| `address` | string \| null | detail view only |
| `category` | `'Feedback' \| 'Question' \| 'General Enquiry'` | filterable |
| `comment` | string | detail view |
| `ownerUserId` | string | not shown as an inbox column (internal) |
| `status` | `'New' \| 'In Progress' \| 'Resolved'` | filterable, sortable, mutated by this epic's status-change action |
| `replyNote` | string \| null | written by this epic's resolve action; required before status becomes `Resolved` |
| `createdAt` | ISO datetime | sortable ("date received") |
| `updatedAt` | ISO datetime | updated on every status change |

No schema changes. This epic's "write" surface is limited to: `status`, `replyNote`, `updatedAt` (status-change actions), and full-record removal (delete).

---

## Functional Requirements

- **R1:** A Support Agent (or Admin) sees an inbox of all enquiries that is sortable, filterable, and paginated.
- **R2:** A Support Agent (or Admin) changes an enquiry's status along New → In Progress → Resolved.
- **R3:** Resolving an enquiry requires a reply note; the enquiry cannot be resolved without one.
- **R4:** Resolved is terminal — status-change actions hide once an enquiry is resolved.
- **R5:** An Admin can delete an enquiry, behind a confirmation dialog. Support Agents and Visitors cannot delete (delete action hidden for them).

---

## Business Rules

- **BR1:** The inbox shows every enquiry regardless of `ownerUserId` — this epic is the one place the app deliberately breaks Visitor-style single-owner scoping, and it is gated to Support Agent / Admin only (per project.md §Roles & Permissions and §Compliance note).
- **BR2:** Sorting applies to at least `createdAt` (date received), `status`, and `name`; sort order (asc/desc) is toggleable per column.
- **BR3:** Filtering applies to at least `status` and `category`, and filters combine (e.g. status=New AND category=Question); an empty result set shows an explicit "no enquiries match" state, not a blank table.
- **BR4:** Pagination uses a fixed page size (e.g. 10 or 20 rows) with page controls; the current filter/sort selection is preserved across page navigation.
- **BR5:** Status only advances forward — New → In Progress → Resolved. There is no UI path to move a status backward (e.g. Resolved → In Progress) once set forward; Resolved cannot be un-resolved.
- **BR6:** The reply-note requirement is enforced at the point of resolving: the "Resolve" action opens a form/dialog requiring a non-empty reply note; submitting resolves the enquiry (sets `status = 'Resolved'`, stores `replyNote`, stamps `updatedAt`) only when the note is present. A resolve attempt with an empty note is blocked with a visible validation message, not silently accepted.
- **BR7:** Once `status === 'Resolved'`, the status-change controls (advance to next status, resolve action) are hidden from the row/detail view for every role — this is a UI/UX affordance on top of the terminal-status invariant, not a re-implementation of it (BR5 already prevents a backward or repeated transition).
- **BR8:** The delete action is visible only to Admin; Support Agent and Visitor never see a delete control anywhere in the inbox or enquiry detail view (RBAC action-hiding, per project.md §Roles & Permissions).
- **BR9:** Delete requires an explicit confirmation dialog naming the enquiry (e.g. by requester name/email) before the record is removed; dismissing the dialog leaves the enquiry untouched.
- **BR10:** Deleting an enquiry is immediate and permanent within the mock/in-memory data layer (no soft-delete or undo) — the confirmation dialog is the sole safeguard.

---

## Key Workflows

### 1. Browse and triage the inbox
1. A signed-in Support Agent or Admin lands on (or navigates to) the inbox.
2. All enquiries render in a paginated table, most recent first by default.
3. User applies a filter (status and/or category) and/or changes sort column/direction; the table updates and pagination resets to page 1 for a new filter, or is preserved across a page navigation with the same filter.

### 2. Advance a status (New → In Progress)
1. User opens an enquiry with status `New`.
2. User triggers "Move to In Progress."
3. Status updates to `In Progress`, `updatedAt` stamps, and the inbox/detail view reflects the new status immediately.

### 3. Resolve an enquiry (In Progress → Resolved, with reply note)
1. User opens an enquiry with status `In Progress` (or `New`, if the workflow allows resolving directly) and triggers "Resolve."
2. A reply-note input appears; user must type a non-empty note.
3. On submit with a note present: `status` becomes `Resolved`, `replyNote` is stored, `updatedAt` stamps; status-change controls disappear from that enquiry going forward.
4. On submit with an empty note: a visible validation message blocks the resolve; the enquiry remains in its prior status.

### 4. Delete an enquiry (Admin only)
1. Admin opens an enquiry (or a row action in the inbox) and triggers "Delete."
2. A confirmation dialog names the enquiry and asks the Admin to confirm.
3. On confirm: the enquiry is permanently removed; the inbox list updates (pagination/counts adjust accordingly).
4. On cancel: the dialog closes; the enquiry is unchanged and still present.

---

## Feature NFRs

- **NFR-1:** Filter, sort, and pagination changes reflect in the visible table within a perceived-instant response (no loading spinner needed given the mock/in-memory data layer — this is a UX/perf expectation, not a real network-latency budget).
- **NFR-2:** The confirmation dialog for delete is keyboard-operable (focus trapped inside, Escape cancels, Enter/click confirms) per the baseline accessibility NFR (project.md NFR-base-1).

---

## Out of Scope

- Creating or editing enquiries beyond status/reply-note changes and delete — enquiry creation belongs to the Visitor-facing `visitor-enquiries` epic.
- Bulk actions (multi-select resolve/delete) — one enquiry at a time only.
- Any backward status transition or "reopen a resolved enquiry" affordance — Resolved is final per BR5/BR7.
- Real-time updates / notifications when a new enquiry arrives — the inbox reflects the current in-memory state on render/refresh, not a live push feed.
- Exporting or printing the inbox — not requested.

---

## Notes & Caveats

- No prototype source was provided (`documentation/` did not include `prototype-src/` or `genesis.md`); this brief was authored from the epic's assigned requirements plus the inherited `Enquiry` model in `auth-rbac-foundation`'s brief, not extracted from prototype code.
- Because the data source is mock-only (project.md §Data Source & Backend Integration), delete and status mutations act on the in-memory/mock fixture store — there is no real persistence layer to reconcile with, and no soft-delete/undo is implied by that store's semantics (see BR10).
