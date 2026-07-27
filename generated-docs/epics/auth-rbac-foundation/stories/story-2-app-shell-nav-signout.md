# Story 2 — Authenticated app shell: role-based nav and sign-out

- **Slug:** story-2-app-shell-nav-signout
- **Requirement IDs:** R3, R5, BR5
- **Roles:** Visitor, Support Agent, Admin
- **Route:** /inbox
- **Target file:** web/src/app/(app)/layout.tsx
- **Page action:** create_new
- **Infrastructure-only:** false

## Plain summary

Once signed in you see the app shell with navigation showing only the areas your role is allowed into — Visitors don't see inbox navigation, Agents and Admins do. A Sign Out control returns you to sign-in, and after signing out you can't get back in with the browser Back button or by re-typing a protected address.

## Summary

Adds the (app) route-group layout that all signed-in pages render inside, with role-aware navigation (the action-hiding surface for this epic), a sign-out control that clears the simulated session, and placeholder contact-form and inbox landing pages. Verifies no stale role leaks through after sign-out, including the browser-Back / bfcache path.

## Acceptance criteria

- **AC-1** (vitest): The app shell navigation shows only the areas allowed for the signed-in role — a Visitor sees no inbox navigation; an Agent or Admin does.
- **AC-2** (vitest): A sign-out control is visible in the app shell for every signed-in role.
- **AC-3** (playwright): Clicking Sign Out clears the session and returns the user to the sign-in page.
- **AC-4** (playwright): After signing out, pressing the browser Back button does not reveal the previously-viewed page — the user is returned to sign-in.
- **AC-5** (playwright): After signing out, re-entering a protected URL sends the user to sign-in — no previous role leaks through.

## Manual test checklist

- Sign in as an Agent → you see inbox navigation in the app shell
- Sign in as a Visitor → you do NOT see inbox navigation
- Click Sign Out → you go back to the sign-in page
- Sign in, sign out, then press the browser Back button → you're sent to sign-in, not back into the app
- After signing out, type a protected URL in the address bar → you're sent to sign-in

## Infrastructure reuse notes

- Renders inside the SessionProvider from Story 1; reuse its session/role state — do not re-implement.
- Compose nav + sign-out from Shadcn primitives; reference tokens in `globals.css`.
- Placeholder contact-form and inbox landing pages are fine here — real UIs land in later epics.
