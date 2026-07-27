# Build journal — Sign-in, Roles & Enquiry Data Foundation

## Story 1 — Sign-in with role-based landing

- Sign-in now works end to end for the three seeded accounts: you land on the contact form as a Visitor, or the inbox as a Support Agent/Admin, and a wrong email or password shows one plain "we could not sign you in" message without saying whether the account exists. You stay signed in across a page refresh.
- Simulated session expiry is checked in the browser by comparing a stored expiry timestamp against the current time, rather than relying on the session cookie's own lifetime — this is what lets the app correctly re-ask for sign-in once the (simulated) 24-hour session has elapsed.
- Adjusted the mock-data startup so the app waits for the in-browser mock service to be ready before it checks who is signed in; without this, the very first check on page load could miss the mock and wrongly sign everyone out on each load.
