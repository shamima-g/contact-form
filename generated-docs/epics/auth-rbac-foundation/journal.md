# Build journal — Sign-in, Roles & Enquiry Data Foundation

## Story 1 — Sign-in with role-based landing

- Sign-in now works end to end for the three seeded accounts: you land on the contact form as a Visitor, or the inbox as a Support Agent/Admin, and a wrong email or password shows one plain "we could not sign you in" message without saying whether the account exists. You stay signed in across a page refresh.
- Simulated session expiry is checked in the browser by comparing a stored expiry timestamp against the current time, rather than relying on the session cookie's own lifetime — this is what lets the app correctly re-ask for sign-in once the (simulated) 24-hour session has elapsed.
- Adjusted the mock-data startup so the app waits for the in-browser mock service to be ready before it checks who is signed in; without this, the very first check on page load could miss the mock and wrongly sign everyone out on each load.

## Story 2 — Authenticated app shell: role-based nav and sign-out

- Turned the root layout's `<main>` wrapper into a plain `<div>` so the new signed-in app shell can own the page's single `<main>` landmark (avoids duplicate-landmark accessibility failures). Sign-in and the home redirect are unaffected.
- Relocated the placeholder Contact and Inbox pages into the new signed-in app shell so they render with the header nav + sign-out. The public URLs (/contact, /inbox) are unchanged.
- Navigation now shows only what your role can reach — Visitors don't see an Inbox link; Agents and Admins do — and a Sign Out control is always available. After signing out, pressing Back or re-typing a protected address sends you back to sign-in.

## Story 3 — Route permission guard with in-page permission-denied banner

- A signed-in Visitor who opens the inbox link directly now sees a plain "You don't have access to the inbox" message inside the app (not an error page, and not kicked back to sign-in), while Support Agents and Admins see the inbox as before. The check also holds on direct URL entry and refresh, and the protected content never briefly flashes.
- Consolidated the session hook to one canonical location; the previous import path still works via a thin forwarding file, so nothing about how sign-in or sessions behave changed.

## Story 4 — Enquiry data model and seed fixtures

- The shared Enquiry record and a spread of realistic sample enquiries (every category, every status, all owned by the seeded Visitor) were set up as part of the project's shared mock data, so the next epics have data to work with. Verified by automated tests; no separate screen.
