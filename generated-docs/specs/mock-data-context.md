# Mock Data Context

Generated: 2026-07-27
Source spec: generated-docs/specs/api-spec.yaml

## Data Conventions
- ID format: stable string slugs (e.g. `user-visitor`, `enquiry-feedback-new`) for seeded/canonical rows; sequential `entity-N` for factory-generated rows without a pinned id.
- Pagination envelope: `{ items, total }`, sliced via `limit`/`offset` query params (see `GET /enquiries`). No `page`/`pageSize` in this project's spec.
- Date format: ISO 8601 (`2026-07-01T09:00:00.000Z`).
- Session simulation: a real browser cookie (`session=<role>`), written/read directly via `document.cookie` inside handler resolvers (MSW browser-mode handlers run in the page's main-thread context). `Set-Cookie` response headers cannot be used — it's a forbidden header name in the Fetch spec — so this is the only way a simulated BFF session survives a page refresh (BR4).

## Entities and Sample Values
### User
- Source: factory `web/src/mocks/data/user.ts` (`seededUsers`, `seededCredentials`) and `web/src/mocks/data/identity.ts` (`userInfoFor`).
- Three seeded users, one per role: `visitor@example.com` / Visitor, `agent@example.com` / Support Agent, `admin@example.com` / Admin — all password `Test123` (`SEED_PASSWORD`).
- `auth/login` and `auth/userinfo` both resolve through `userInfoFor(role)` so the two endpoints never drift onto different User shapes.

### Enquiry
- Source: factory `web/src/mocks/data/enquiry.ts` (`createEnquiry`, `seededEnquiries`).
- `handlers.ts` composes `seededEnquiries` (the canonical 3-item brief seed — one per category, one per status) with 6 additional `createEnquiry(...)` calls in `ADDITIONAL_ENQUIRIES`, filling out the full 3-category x 3-status grid (9 items total) so the `category` and `status` list filters each have >=2 items per enum value to demonstrably filter.
- All seeded/additional enquiries are attributed to the single seeded Visitor (`ownerUserId: 'user-visitor'`) — there is only one seeded Visitor account, per the epic brief's Data Model.

## Sample Data Used
None — no sample-data path was recorded in project.md §Data Source & Backend Integration (mock-only, no user-provided sample file). All data is synthesised from the OpenAPI schemas and the shared `web/src/mocks/data/` factories.

## Assumptions
- `GET /enquiries` and `GET /enquiries/{id}` role-scoped visibility ("Visitors see only their own enquiries; Support Agent/Admin see all") is described in the spec's endpoint descriptions rather than as a query parameter, so it's enforced in the handler against the simulated session's current user rather than via an explicit `ownerUserId` filter param.
- `POST /auth/login` and `POST /auth/logout` return a generic 401 (`UNAUTHENTICATED`/`INVALID_CREDENTIALS`) rather than distinguishing error subtypes, matching BR1's "never reveal whether the email exists."
