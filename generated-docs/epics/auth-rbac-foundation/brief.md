# Epic: Sign-in, Roles & Enquiry Data Foundation

**Slug:** `auth-rbac-foundation`

Inherits roles, auth, data source, compliance, and styling from project.md.

---

## Goal

Users sign in as a Visitor, Support Agent, or Admin, land on the right page for their role, only see actions they're allowed, get a clear "no permission" message on off-limits links, and can sign out — all on top of a defined enquiry record and seeded sample data.

This epic is the shared foundation (auth, RBAC, and the `Enquiry` data model + fixtures) that the visitor-enquiries and inbox-triage epics build on. It delivers no enquiry-submission or triage UI itself — those are separate epics — but it does deliver a working, navigable shell: sign-in, role-based landing, sign-out, and permission gating on routes that (for now) may be placeholder pages.

---

## Data Model

### `User` (seeded, in-memory)

| Field | Type | Notes |
|---|---|---|
| `id` | string | stable seed id |
| `email` | string | login identifier |
| `password` | string | plaintext for local simulation only — never for production use |
| `role` | `'visitor' \| 'support_agent' \| 'admin'` | |
| `name` | string | display name |

Seeded users:

| Email | Password | Role |
|---|---|---|
| `visitor@example.com` | `Test123` | Visitor |
| `agent@example.com` | `Test123` | Support Agent |
| `admin@example.com` | `Test123` | Admin |

### `Enquiry` (seeded, in-memory)

| Field | Type | Notes |
|---|---|---|
| `id` | string | |
| `name` | string | required |
| `email` | string | required |
| `address` | string \| null | optional |
| `category` | `'Feedback' \| 'Question' \| 'General Enquiry'` | required |
| `comment` | string | required |
| `ownerUserId` | string | id of the Visitor who submitted it |
| `status` | `'New' \| 'In Progress' \| 'Resolved'` | default `New` |
| `replyNote` | string \| null | set when an Agent/Admin resolves |
| `createdAt` | ISO datetime | |
| `updatedAt` | ISO datetime | |

Seed fixtures: at least one enquiry per category (Feedback, Question, General Enquiry) and at least one enquiry per status (New, In Progress, Resolved), attributed to the seeded Visitor user, so downstream epics (visitor-enquiries, inbox-triage) have realistic data on day one.

### `Session` (client-side simulation)

| Field | Type | Notes |
|---|---|---|
| `userId` | string | |
| `role` | same enum as `User.role` | denormalized for fast checks |
| `expiresAt` | ISO datetime | client-simulated session lifetime |

---

## Functional Requirements

- **R1:** Authenticated sign-in with three seeded users mapping to Visitor / Support Agent / Admin. Auth is a modeled BFF surface (login/logout/userinfo, cookie-session shape) backed by a client-side simulation — no real backend. Seeded users: `visitor@example.com` / `Test123` (Visitor), `agent@example.com` / `Test123` (Support Agent), `admin@example.com` / `Test123` (Admin).
- **R2:** Role-based landing: Visitor lands on the contact form; Support Agent and Admin land on the inbox.
- **R3:** RBAC action-hiding: actions a role cannot perform are hidden from that role's UI (e.g. triage controls hidden from Visitors, delete hidden from non-Admins).
- **R4:** Permission-denied banner shown in-page when a user opens a direct link to a route their role may not access (no error page, banner instead).
- **R5:** A signed-in user can sign out and is returned to the sign-in screen; after sign-out, protected routes are gated again.
- **R6:** Define the `Enquiry` data model — fields (Name, Email, Address optional, Category [Feedback/Question/General Enquiry], Comment, owner, status, reply note, timestamps) and status enum (New / In Progress / Resolved). Provide in-memory seeded fixtures: a handful of enquiries across the three categories and statuses, plus the three seeded users. All server behaviour simulated client-side.

---

## Business Rules

- **BR1:** Sign-in fails with a visible, generic error message on wrong email/password — never reveals whether the email exists.
- **BR2:** A route's role requirement is checked on every navigation (including direct URL entry / refresh), not only via hidden nav links — hiding a link is a UX affordance, not the enforcement boundary.
- **BR3:** The permission-denied banner names the action or page, without exposing implementation detail (e.g. "You don't have access to the inbox" rather than a raw route/role dump).
- **BR4:** Session state (current user + role) persists across a page refresh for the lifetime of the simulated session, then re-gates on expiry.
- **BR5:** Signing out clears the simulated session entirely — a subsequent sign-in must re-authenticate, no stale role leaks through.
- **BR6:** `Enquiry.ownerUserId` is always set at creation time (seed data included) — it is the basis later epics use for Visitor-scoped visibility (see project.md §Compliance note on enquiry scoping).

---

## Key Workflows

### 1. Sign in and land on role-appropriate page
1. User opens the app (unauthenticated) — redirected to sign-in.
2. User enters seeded credentials for their role and submits.
3. On success, app sets the simulated session and redirects: Visitor → contact form; Support Agent/Admin → inbox.
4. On failure, a generic error message displays; user remains on sign-in.

### 2. Attempt an off-limits route
1. A signed-in Visitor opens (or is linked to) the inbox route directly.
2. Route-level check detects the role mismatch.
3. In-page permission-denied banner renders (no navigation to a separate error page); Visitor stays oriented within the app shell.

### 3. Sign out
1. Signed-in user triggers sign-out from the app shell.
2. Simulated session is cleared.
3. User is returned to the sign-in screen; subsequent attempts to hit protected routes re-gate.

---

## Feature NFRs

- **NFR-1:** Sign-in round trip (submit → redirect to landing page) completes in under 1s given the client-side simulation (no network latency to mask).
- **NFR-2:** Route-guard checks run before protected content paints, to avoid a flash of unauthorized content.

---

## Out of Scope

- Real backend / OIDC provider integration — explicitly a client-side simulation per project.md.
- Password reset, account creation, or multi-factor auth — only the three seeded users exist; no self-service account management.
- The actual contact-form submission UI (visitor-enquiries epic) and inbox triage UI (inbox-triage epic) — this epic delivers the data model, seed fixtures, auth, and RBAC shell they both sit on top of.

---

## Notes & Caveats

- No prototype source was provided (`documentation/` did not include `prototype-src/` or `genesis.md`); this brief was authored from the epic's assigned requirements, not extracted from prototype code.
- Because there is no real backend, "sign-in," "sign-out," and route protection are all simulated client-side (e.g. in-memory store / a mock session cookie set by a Next.js route handler standing in for a BFF). Do not let this simulation leak production-looking security claims (e.g. no claim of server-verified sessions) into UI copy or documentation.
