# Architecture & Reuse Registry
> One line per durable thing. Edit the line when it changes; delete it when the thing is gone.
> No story narrative, no dates, no rationale.

## Shared utilities & components
| Export | Location | Capability |
|---|---|---|
| `readScalarParam`, `readArrayParam`, `paginate` | `web/src/mocks/handler-utils.ts` | Shared MSW handler serving mechanics — reading scalar/array query params and slicing a dataset via `limit`/`offset` pagination; composed by every list handler in `web/src/mocks/handlers.ts` |
| `SessionProvider`, `useSession` | `web/src/lib/auth/session.tsx` | App-wide client session — hydrates the current user from `GET /auth/userinfo`, exposes `{ user, isAuthenticated, isLoading, signIn, signOut }`; the basis for all role-gating, action-hiding, and route guards |
| `landingPathForRole` | `web/src/lib/auth/permissions.ts` | Role → landing route map (Visitor `/contact`; Support Agent & Admin `/inbox`); shared by the sign-in redirect and the route guard |

## Conventions
- MSW handlers compose entity data from the shared factories in `web/src/mocks/data/` (never re-derive an entity's shape inline); auth/userinfo responses source from `userInfoFor(role)` in `web/src/mocks/data/identity.ts`.
- The simulated BFF session (mock-only data source) is a real cookie (`session=<role>`) written/read via `document.cookie` inside handler resolvers, not an in-memory variable — this is what makes it survive a page refresh.
- Simulated session expiry (BR4) is enforced client-side in `SessionProvider`: a `session_expires_at` cookie (epoch ms) is compared against `Date.now()` on each hydration — not the session cookie's own max-age, which real-time-based test clocks cannot advance.
- `MockProvider` holds back rendering its children until the MSW worker is intercepting (mock mode only), so client-side hydration (e.g. `SessionProvider`'s userinfo fetch) never races the worker and wrongly resolves against the real backend.

## Cross-epic debt
- (none yet)
