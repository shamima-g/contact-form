/**
 * Project-wide User mock data — the single source of truth for the three seeded
 * users, shared by the client-side auth simulation and BOTH test layers
 * (Vitest via `@/mocks/data/user`, Playwright via relative `../src/mocks/data/user`).
 *
 * Anchored to `User` / `UserRole` in src/types/api-generated.ts (generated from
 * generated-docs/specs/api-spec.yaml). The generated `User` is the AUTHENTICATED
 * shape login/userinfo return — it deliberately carries no `password`. Passwords
 * live only in `seededCredentials` below, for the simulated sign-in to check, and
 * never leak into the `User` payloads the app renders.
 *
 * Import discipline (so the e2e layer resolves these without `@/` alias plumbing):
 * type-only imports via relative path, sibling factories via relative path — no `@/`.
 */
import type { User, UserRole } from '../../types/api-generated';

let userSeq = 0;

/**
 * Factory for an arbitrary User. Realistic canonical defaults; pass `overrides`
 * to pin any field (e.g. `createUser({ role: 'admin' })`).
 */
export function createUser(overrides: Partial<User> = {}): User {
  userSeq += 1;
  return {
    id: `user-${userSeq}`,
    email: `user${userSeq}@example.com`,
    role: 'visitor',
    name: `Test User ${userSeq}`,
    ...overrides,
  };
}

/**
 * Shared plaintext password for all three seeded users (local simulation ONLY —
 * see brief §Data Model; never a production credential).
 */
export const SEED_PASSWORD = 'Test123';

export const visitorUser: User = {
  id: 'user-visitor',
  email: 'visitor@example.com',
  role: 'visitor',
  name: 'Vera Visitor',
};

export const agentUser: User = {
  id: 'user-agent',
  email: 'agent@example.com',
  role: 'support_agent',
  name: 'Sam Agent',
};

export const adminUser: User = {
  id: 'user-admin',
  email: 'admin@example.com',
  role: 'admin',
  name: 'Ada Admin',
};

/** The three seeded users, keyed by their role via {@link seededUserByRole}. */
export const seededUsers: readonly User[] = [visitorUser, agentUser, adminUser];

/** Every role this app supports, in landing-priority order. */
export const userRoles: readonly UserRole[] = [
  'visitor',
  'support_agent',
  'admin',
];

/** Look up the seeded User for a role. Throws on an unknown role (no silent fallback). */
export function seededUserByRole(role: UserRole): User {
  const user = seededUsers.find((u) => u.role === role);
  if (!user) {
    throw new Error(`seededUserByRole: no seeded user for role "${role}"`);
  }
  return { ...user };
}

/**
 * Sign-in credential for a seeded user. Kept separate from {@link User} because
 * `password` is not part of the authenticated User contract — the simulated
 * auth layer checks against this, the app never renders it.
 */
export interface SeededCredential {
  email: string;
  password: string;
  user: User;
}

export const seededCredentials: readonly SeededCredential[] = [
  { email: visitorUser.email, password: SEED_PASSWORD, user: visitorUser },
  { email: agentUser.email, password: SEED_PASSWORD, user: agentUser },
  { email: adminUser.email, password: SEED_PASSWORD, user: adminUser },
];
