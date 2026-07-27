/**
 * Role-based routing rules for the auth-rbac-foundation epic.
 *
 * The single source of truth for where each role lands after sign-in (R2) and,
 * later in the epic, which roles a given route admits. project.md §Roles:
 * Visitor -> the public contact form; Support Agent and Admin -> the back-office
 * inbox. Keep route decisions here so the sign-in redirect (Story 1) and the
 * route guard (Story 3) stay in agreement.
 */
import type { UserRole } from '@/types/api-generated';

/** Canonical landing route for each role after a successful sign-in (R2). */
const LANDING_PATH_BY_ROLE: Record<UserRole, string> = {
  visitor: '/contact',
  support_agent: '/inbox',
  admin: '/inbox',
};

/**
 * The in-app path a role should land on after signing in. Support Agent and
 * Admin share the inbox; a Visitor lands on the contact form.
 */
export function landingPathForRole(role: UserRole): string {
  return LANDING_PATH_BY_ROLE[role];
}
