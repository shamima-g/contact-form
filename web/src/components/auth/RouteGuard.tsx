'use client';

/**
 * Route-level RBAC enforcement boundary (Story 3, R4 / BR2 / BR3 / NFR-2).
 *
 * Wraps a protected page's content and reads the current session role. When the
 * signed-in user's role is NOT in `allowedRoles`, it renders an in-page
 * permission-denied banner (Shadcn `alert`) IN PLACE OF `children` — same URL,
 * inside the app shell, never a separate error page and never bounced to
 * sign-in (the user is authenticated, just not authorized).
 *
 * Because the banner is returned instead of `children`, the protected content is
 * never mounted for a disallowed role — the guard decision precedes any content
 * paint, so there is no flash of unauthorized content (NFR-2). The (app) shell
 * layout already holds back rendering until session hydration settles, so by the
 * time this guard mounts the role is known; the check therefore applies on direct
 * URL entry and on refresh alike (BR2), independent of nav-link hiding.
 *
 * The banner names the page in plain language via `pageLabel` (e.g. "the inbox")
 * and exposes no route path or role token (BR3).
 */

import type { ReactNode } from 'react';

import { useSession } from '@/lib/auth/session';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import type { UserRole } from '@/types/api-generated';

interface RouteGuardProps {
  /** Roles permitted to see the protected content. */
  allowedRoles: UserRole[];
  /** Plain-language name of the page, used in the denied banner copy. */
  pageLabel: string;
  /** The protected content, rendered only for an allowed role. */
  children: ReactNode;
}

export function RouteGuard({
  allowedRoles,
  pageLabel,
  children,
}: RouteGuardProps) {
  const { user } = useSession();

  const isAllowed = user !== null && allowedRoles.includes(user.role);

  if (!isAllowed) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Access denied</AlertTitle>
        <AlertDescription>
          You don&apos;t have access to the {pageLabel}. If you think this is a
          mistake, contact an administrator.
        </AlertDescription>
      </Alert>
    );
  }

  return <>{children}</>;
}
