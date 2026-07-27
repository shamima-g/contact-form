# Story 3 — Route permission guard with in-page permission-denied banner

- **Slug:** story-3-rbac-guard-banner
- **Requirement IDs:** R4, BR2, BR3, NFR-2
- **Roles:** Visitor, Support Agent, Admin
- **Route:** /inbox
- **Target file:** web/src/components/auth/RouteGuard.tsx
- **Page action:** create_new
- **Infrastructure-only:** false

## Plain summary

If you open a page your role isn't allowed to see — for example a Visitor opening the inbox link directly — you get a clear in-page message like "You don't have access to the inbox" instead of an error page, and you stay inside the app. The check runs on every visit, including typing the address directly or refreshing.

## Summary

Adds the route-level RBAC enforcement boundary that runs on every navigation (direct URL entry and refresh included), independent of nav-link hiding. When a signed-in user hits a route their role may not access, an in-page permission-denied banner renders in place of the protected content — plain-language, no route/role internals — while keeping the user in the app shell. Guard resolves before protected content paints (no flash of unauthorized content).

## Acceptance criteria

- **AC-1** (playwright): A Visitor opening an off-limits route directly (e.g. the inbox) sees an in-page permission-denied banner instead of the protected content, and stays within the app shell — no separate error page.
- **AC-2** (vitest): The permission-denied banner names the page or action in plain language (e.g. "You don't have access to the inbox") and exposes no route or role internals.
- **AC-3** (playwright): The role check applies on direct URL entry and on refresh, not only when reached via a nav link.
- **AC-4** (playwright): Protected content for a disallowed role is never rendered — the guard decision precedes any content paint.
- **AC-5** (playwright): An allowed role (Agent or Admin) opening the inbox sees the inbox content, not the banner.

## Manual test checklist

- Sign in as a Visitor, then type the inbox URL in the address bar → you see a 'you don't have access' banner on the page, not an error page
- Check the banner names the inbox in plain words with no technical details
- Sign in as an Agent, open the inbox URL → you see the inbox, no banner
- As a Visitor on an off-limits route, refresh → you still see the banner, not the protected content

## Infrastructure reuse notes

- Enforcement is independent of Story 2's nav-hiding — this is the security boundary; nav-hiding is convenience only.
- Reuse the SessionProvider role state; the guard decides before content paints.
- Compose the banner from the Shadcn `alert` primitive; reference tokens in `globals.css`.
