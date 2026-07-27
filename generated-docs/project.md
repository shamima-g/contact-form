<!--
This template defines project.md for the epic-branch workflow.

Filename contract: generated-docs/project.md (committed to main, stable across epics)

Pure markdown — no YAML front-matter, no machine parsing. Claude reads this
file directly during agent runs to pick up project-level facts. The dashboard
and other automated consumers read state.json instead.

What belongs HERE (project-level, stable across epics):
  - Roles & Permissions
  - Authentication
  - Data Source & Backend Integration
  - Compliance
  - Styling & Branding
  - Baseline NFRs (apply to all features)
  - Prototype source (if any)

What belongs in per-epic brief.md (not here):
  - Data Model
  - Functional Requirements (R-IDs)
  - Business Rules (BR-IDs)
  - Key Workflows
  - Feature-specific NFRs
  - Out of Scope
  - Notes & Caveats

Project-level edits during BUILD: developer halts, orchestrator opens a
project-change/<slug> PR to main, in-flight epic branches rebase.
Never edit project.md from an epic branch.
See .claude/policies/epic-branch-concurrency.md §6.1.
-->

# Contact & Enquiry Management

A Contact & Enquiry Management app where a Visitor submits a contact enquiry and a Support Agent (or Admin) triages it through a role-gated back-office inbox. It exercises the template's full auth + RBAC surface (role-based landing, action-hiding, permission-denied banner) across three roles.

| Field | Value |
|---|---|
| Project slug | `contact-form` |
| Created | 2026-07-27 |
| Intake source | docs |
| Backend connectivity | mock-only |

---

## Roles & Permissions

**Template:** `custom`

| Permission | Visitor | Support Agent | Admin |
|---|---|---|---|
| Submit an enquiry (public contact form) | ✓ | | |
| View own submissions (read-only) | ✓ | | |
| View all enquiries (inbox) | | ✓ | ✓ |
| Search / filter / sort the inbox | | ✓ | ✓ |
| Change enquiry status (New → In Progress → Resolved) | | ✓ | ✓ |
| Resolve an enquiry with a reply note | | ✓ | ✓ |
| Delete an enquiry (behind confirmation) | | | ✓ |
| Sign in | ✓ | ✓ | ✓ |

**Landing pages:** Visitor → Contact form; Support Agent → Inbox; Admin → Inbox.

> Permissions extend during BUILD as new stories surface new actions — see [agent-autonomy.md](.claude/shared/agent-autonomy.md). Additions land here via a project-change PR (§6.1 of the epic-branch plan). Permission removals or role-set changes halt for user review.

---

## Authentication

| Field | Value |
|---|---|
| Method | `bff` |
| BFF login endpoint (if BFF) | *Not yet specified — modeled after standard BFF login shape (e.g. `POST /api/auth/login`), backed by a client-side simulation rather than a live server* |
| BFF userinfo endpoint (if BFF) | *Not yet specified — modeled after standard BFF userinfo shape (e.g. `GET /api/auth/userinfo`), backed by a client-side simulation* |
| BFF logout endpoint (if BFF) | *Not yet specified — modeled after standard BFF logout shape (e.g. `POST /api/auth/logout`), backed by a client-side simulation* |
| Custom auth notes (if custom) | BFF pattern was chosen because the app is role-gated (Visitor / Support Agent / Admin) with role-based landing, RBAC action-hiding, and a permission-denied banner on direct links — so it needs authenticated roles to exercise. **However, per the prototype invariants there is NO real backend: the auth itself is SIMULATED CLIENT-SIDE.** Model the BFF auth surface (login/logout/userinfo, cookie-session shape) but back it with a client-side simulation, not a live OIDC provider. Seeded users for local sign-in: `visitor@example.com` / `Test123` (Visitor), `agent@example.com` / `Test123` (Support Agent), `admin@example.com` / `Test123` (Admin). |

> Auth method is never inferred — the user must confirm explicitly per [authentication-intake.md](.claude/policies/authentication-intake.md).

---

## Data Source & Backend Integration

| Field | Value |
|---|---|
| Data source | `mock-only` |
| Backend status | `N/A` |
| Mock layer required | yes |

<!-- Backend connectivity subsection omitted — data source is mock-only; no backend to probe. -->

### API specs

| Path | Source |
|---|---|
| None — mock-only data source; no OpenAPI spec was provided in `documentation/` | N/A |

---

## Compliance

**Applicable domains:** None (confirmed at intake)
**Region (if Personal data applies):** N/A

### Compliance Requirements

- No compliance domains were identified during intake screening. The app is not a regulated domain (no payment, health, or industry-regulated data).
- `[NOTE]` The contact form collects personal data (name, email, optional address, comment). While no formal compliance domain (GDPR/POPIA/CCPA) was flagged as applicable, enquiries MUST remain role-scoped as an application-level access control: a Visitor can see only their own submitted enquiries, never another Visitor's or the aggregate inbox. Support Agents and Admins see the full inbox; Visitors never do.

---

## Styling & Branding

| Field | Value |
|---|---|
| Primary brand color | `#2563EB` <!-- Tailwind blue-600 — Shadcn default, no bespoke design system requested --> |
| Accent / secondary | `#64748B` <!-- Tailwind slate-500 --> |
| Background (light) | `#FFFFFF` |
| Background (dark, if applicable) | `#0A0A0A` |
| Font family (headings) | system UI stack |
| Font family (body) | system UI stack |
| Theme | light only |
| Source | defaulted — Shadcn defaults with a clean, neutral palette (no bespoke design system requested) |

> Component-specific styling (button radii, card shadows, etc.) emerges during BUILD. This section captures only palette intent and typography per [styling-centralisation.md](.claude/policies/styling-centralisation.md).

---

## Baseline NFRs

- **NFR-base-1:** Accessibility — WCAG 2.1 Level AA baseline
- **NFR-base-2:** Performance — First Contentful Paint < 2.5s on a mid-tier mobile network
- **NFR-base-3:** Responsive design — mobile (≥360px) / tablet (≥768px) / desktop (≥1280px) breakpoints
- **NFR-base-4:** Browser support — latest two versions of Chrome / Edge / Firefox / Safari
- **NFR-base-5:** Error UX — user-visible error states with retry affordance for all async operations

<!-- No connectivity-derived baseline NFRs — mock-only data source, no real backend, no smoke test run. -->
