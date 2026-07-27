# Epic Plan — Contact & Enquiry Management

Every epic in this project, what it delivers, and what it builds on. Live status
(not started / in flight / done) is shown by `/status` and the dashboard.

> Plan only — edited during planning on `main`, never on an epic branch.

## Epics

| # | Epic | Delivers | Builds on |
|---|---|---|---|
| 1 | Sign-in, Roles & Enquiry Data Foundation (`auth-rbac-foundation`) | Sign in as Visitor / Support Agent / Admin, role-based landing, action-hiding, permission-denied banner, sign-out, and the shared Enquiry data model + seed data | — |
| 2 | Submit & Review Contact Enquiries (`visitor-enquiries`) | A Visitor submits an enquiry, sees a confirmation of what was sent, and reviews their own past submissions (own only) | Sign-in, Roles & Enquiry Data Foundation (`auth-rbac-foundation`) |
| 3 | Triage Inbox (`inbox-triage`) | A sortable/filterable/paginated inbox for Agents & Admins, status flow New → In Progress → Resolved (resolve needs a note, Resolved is final), Admin delete behind a confirmation | Sign-in, Roles & Enquiry Data Foundation (`auth-rbac-foundation`) |

## Coverage

Everything in the spec is assigned to an epic:

| What you asked for | Epic |
|---|---|
| Sign in as one of three seeded users (R1) | Sign-in, Roles & Enquiry Data Foundation (`auth-rbac-foundation`) |
| Land on the right page for your role (R2) | Sign-in, Roles & Enquiry Data Foundation (`auth-rbac-foundation`) |
| Only see the actions your role is allowed (R3) | Sign-in, Roles & Enquiry Data Foundation (`auth-rbac-foundation`) |
| Get a clear 'no permission' message on off-limits links (R4) | Sign-in, Roles & Enquiry Data Foundation (`auth-rbac-foundation`) |
| Sign out (R5) | Sign-in, Roles & Enquiry Data Foundation (`auth-rbac-foundation`) |
| Define the enquiry record and its statuses, with seeded data (R6) | Sign-in, Roles & Enquiry Data Foundation (`auth-rbac-foundation`) |
| Submit a contact enquiry (R7) | Submit & Review Contact Enquiries (`visitor-enquiries`) |
| See a confirmation of what you sent (R8) | Submit & Review Contact Enquiries (`visitor-enquiries`) |
| Review your own past submissions (R9) | Submit & Review Contact Enquiries (`visitor-enquiries`) |
| A Visitor sees only their own enquiries (R10) | Submit & Review Contact Enquiries (`visitor-enquiries`) |
| Work all enquiries from an inbox (R11) | Triage Inbox (`inbox-triage`) |
| Move an enquiry through its statuses (R12) | Triage Inbox (`inbox-triage`) |
| Resolving requires a reply note (R13) | Triage Inbox (`inbox-triage`) |
| A resolved enquiry is final (R14) | Triage Inbox (`inbox-triage`) |
| An Admin can delete an enquiry (R15) | Triage Inbox (`inbox-triage`) |

_15 requirements, all assigned._
