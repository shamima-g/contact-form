# Epic: Submit & Review Contact Enquiries (Visitor)

Inherits roles, auth, data source, compliance, and styling from project.md.

**Depends on:** `auth-rbac-foundation` (Sign-in, Roles & Enquiry Data Foundation) — that epic defines sign-in, the three roles, role-based landing, and the base `Enquiry` record + seed data. This epic builds the Visitor-facing submission and history screens on top of that foundation and must not redefine or duplicate those pieces.

---

## Goal

A Visitor submits a contact enquiry, sees a confirmation of exactly what they sent, and can review their own past submissions — and only ever sees their own.

---

## Data Model

This epic does not introduce a new entity — it reads and writes the `Enquiry` record defined by `auth-rbac-foundation`, and adds no fields beyond what that record already needs to support submission. Documented here for this epic's context (source of truth remains the foundation epic's brief once written):

**Enquiry** (existing entity, consumed by this epic)

| Field | Type | Required | Notes |
|---|---|---|---|
| `id` | string | yes | generated on submit |
| `name` | string | yes | Visitor-entered |
| `email` | string | yes | Visitor-entered; validated as an email format |
| `address` | string | no | Visitor-entered; optional |
| `category` | enum: `Feedback` \| `Question` \| `General Enquiry` | yes | Visitor-selected |
| `comment` | string | yes | Visitor-entered |
| `status` | enum: `New` \| `In Progress` \| `Resolved` | yes | defaulted to `New` on submit by this epic; transitions owned by the triage epic |
| `submittedBy` | string (user id) | yes | set from the signed-in Visitor's session at submit time — this is the field this epic's access control (R4) filters on |
| `submittedAt` | datetime | yes | set on submit |

**Note & Caveat:** if `auth-rbac-foundation`'s brief (once written) defines these fields with different names or an expanded shape, that brief is authoritative — reconcile this epic's implementation to match rather than diverging.

---

## Functional Requirements

- **R1:** A Visitor submits an enquiry with Name, Email, Address (optional), Category (Feedback / Question / General Enquiry), and Comment. Required fields (Name, Email, Category, Comment) are validated before submit; the submit action is blocked and errors are shown inline until all required fields are valid.
- **R2:** On successful submit, the Visitor lands on a confirmation view showing exactly what was sent (Name, Email, Address if provided, Category, Comment), the form clears, and a "Message sent!" confirmation appears.
- **R3:** A Visitor can view a read-only list/history of their own past submissions (each showing at minimum Category, Comment, status, and submitted date).
- **R4 (HARD access control — security-critical):** A Visitor sees ONLY enquiries where `submittedBy` matches their own signed-in identity. The inbox and other visitors' enquiries are never rendered, fetched, or otherwise reachable by a Visitor — not via UI navigation, not via direct URL, not via API/mock-layer response. This must be enforced at the data-access layer (the mock layer filters by the signed-in user), not just hidden in the UI.

---

## Business Rules

- **BR1:** Category is restricted to exactly three values: `Feedback`, `Question`, `General Enquiry`. No free-text category.
- **BR2:** Address is optional; all other fields (Name, Email, Category, Comment) are required.
- **BR3:** A newly submitted enquiry is always created with status `New`, `submittedBy` set to the current Visitor, and `submittedAt` set to the current time — none of these are Visitor-editable.
- **BR4:** The Visitor's own-submissions view is read-only: a Visitor cannot edit, change the status of, reply to, or delete an enquiry after submitting it (those actions belong to the triage epic, and only for Support Agent / Admin).
- **BR5:** Filtering enquiries by the signed-in Visitor's identity (R4) applies regardless of entry point — list view, detail view (if any), and any mock API call underneath.

---

## Key Workflows

1. **Submit an enquiry:**
   1. Visitor signs in (or is already signed in) and lands on the contact form (per project.md landing-page rule).
   2. Visitor fills Name, Email, Address (optional), selects a Category, enters a Comment.
   3. Visitor submits; required-field validation runs client-side before the request is made.
   4. On success, the Visitor is shown a confirmation view echoing back exactly what was submitted, the form resets, and "Message sent!" is displayed.
   5. The new enquiry is persisted (mock layer) with `status: New`, `submittedBy: <visitor id>`, `submittedAt: now`.

2. **Review own submissions:**
   1. Visitor navigates to "My submissions" (or equivalent).
   2. The view fetches only enquiries where `submittedBy` equals the signed-in Visitor's id.
   3. Visitor sees a read-only list — no edit, status-change, reply, or delete affordances are rendered.
   4. If the Visitor has no past submissions, an empty state is shown (not an error).

---

## Feature NFRs

- **NFR-1:** Client-side validation errors are announced accessibly (associated with their field, not color-only) — consistent with the project's WCAG 2.1 AA baseline.
- **NFR-2:** The confirmation view and own-submissions view degrade gracefully to an empty/error state with retry affordance if the mock layer read/write fails, per baseline NFR-base-5.

---

## Out of Scope

- Inbox view, search/filter/sort of all enquiries, status transitions beyond initial `New`, reply notes, and deletion — all belong to the Triage epic (`Support Agent & Admin`).
- Editing or withdrawing a submitted enquiry once sent.
- Email notifications or any real backend delivery — data source is mock-only per project.md.

---

## Notes & Caveats

- This epic's Data Model section is written provisionally against the `Enquiry` shape implied by the assigned requirements, since `auth-rbac-foundation`'s brief had not yet been written at the time this brief was authored. If that epic's brief defines the entity differently, treat that brief as authoritative and reconcile.
- R4 is flagged HARD/security-critical in the requirement source — treat it as a blocking acceptance criterion, not an enhancement: any implementation that relies solely on hiding UI elements (without filtering the underlying data fetch) does not satisfy this requirement.
