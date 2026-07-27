# Story 1 — Sign-in with role-based landing

- **Slug:** story-1-signin-role-landing
- **Requirement IDs:** R1, R2, BR1, BR4, NFR-1
- **Roles:** Visitor, Support Agent, Admin
- **Route:** /sign-in
- **Target file:** web/src/app/sign-in/page.tsx
- **Page action:** create_new
- **Infrastructure-only:** false

## Plain summary

You sign in with one of the three seeded accounts (Visitor, Support Agent, or Admin) and land on the right page for your role — Visitors on the contact form, Agents and Admins on the inbox. Wrong details show a single generic message, and you stay signed in across a page refresh. While signed out, opening the app sends you to sign-in.

## Summary

Introduces the client-side-simulated BFF auth surface (login/userinfo/logout route handlers standing in for a server, backed by an in-memory store), the SessionProvider that wraps the app, and the seeded User accounts. Delivers the /sign-in page, role-based post-login redirect, generic-error handling that never reveals email existence, session persistence across refresh with expiry re-gating, and replaces the template welcome page so any unauthenticated entry redirects to sign-in.

Seeded users: visitor@example.com / Test123 (Visitor), agent@example.com / Test123 (Support Agent), admin@example.com / Test123 (Admin).

## Acceptance criteria

- **AC-1** (vitest): The sign-in page shows email and password fields and a sign-in button.
- **AC-2** (vitest): A wrong email or password shows a single generic error and keeps the user on sign-in, without indicating whether the email exists.
- **AC-3** (playwright): Signing in as a Visitor lands on the contact form page; signing in as a Support Agent or Admin lands on the inbox page.
- **AC-4** (playwright): A signed-in user who refreshes the page stays signed in and on their current page.
- **AC-5** (playwright): While signed out, visiting the app root or any protected URL directly sends the user to the sign-in page, not a welcome page.
- **AC-6** (playwright): Once the simulated session lifetime elapses, the user is re-gated to sign-in on the next protected navigation.

## Manual test checklist

- Open the app while signed out → you land on the sign-in page, not a welcome page
- Sign in with visitor@example.com / Test123 → you land on the contact form page
- Sign in with agent@example.com / Test123 → you land on the inbox page
- Sign in with admin@example.com / Test123 → you land on the inbox page
- Enter a wrong password → you see a single generic error and stay on sign-in
- Sign in, then refresh the browser → you are still signed in

## Infrastructure reuse notes

- Compose the sign-in form from existing Shadcn primitives (button, card, input, label); add `form`/`alert` via the Shadcn CLI if missing — don't hand-roll.
- Route the simulated BFF calls (POST /api/auth/login, GET /api/auth/userinfo, POST /api/auth/logout as Next.js route handlers) through `web/src/lib/api/client.ts` — never raw fetch.
- Mount the new SessionProvider in the root layout alongside ToastProvider; replace the template welcome page (`web/src/app/page.tsx`) so unauthenticated root entry redirects to sign-in.
- Create the auth/session utilities fresh under `web/src/lib/auth/` + a SessionContext — later epics reuse these.
- Reference palette tokens in `globals.css`; no hex literals.
