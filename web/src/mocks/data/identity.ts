/**
 * Project-wide identity source — the SINGLE place both test layers get the
 * authenticated-user (userinfo) body from, so Vitest and Playwright never drift
 * by hand-writing their own userinfo shapes.
 *
 * `userInfoFor(role)` returns the `User` payload the app gates on (id, email,
 * role, name) for a given role — exactly what the simulated `GET /auth/userinfo`
 * returns. Auth is in scope for this epic (role-based landing, RBAC, sign-out).
 *
 * Import discipline: type-only import + sibling factory via relative path; no `@/`.
 */
import type { User, UserRole } from '../../types/api-generated';
import { seededUserByRole } from './user';

/**
 * The authenticated `User` for a role, as returned by the simulated userinfo
 * endpoint. Throws on an unknown role rather than falling back silently.
 *
 * Both layers consume this: Vitest mocks `getUserInfo` with `userInfoFor('admin')`;
 * the Playwright `mockAuthChain` fulfils `**\/auth/userinfo` with its JSON.
 */
export function userInfoFor(role: UserRole): User {
  return seededUserByRole(role);
}
