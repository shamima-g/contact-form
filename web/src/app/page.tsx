'use client';

/**
 * Root entry point (Story 1) — replaces the starter welcome page.
 *
 * The app has no public landing screen: an unauthenticated visitor is sent to
 * sign-in (AC-5), and a signed-in user is forwarded to their role's landing page
 * (R2). This renders nothing itself — it only decides where to go once the
 * session has hydrated.
 */

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { useSession } from '@/lib/auth/session';
import { landingPathForRole } from '@/lib/auth/permissions';

export default function HomePage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useSession();

  useEffect(() => {
    if (isLoading) return;
    if (isAuthenticated && user) {
      router.replace(landingPathForRole(user.role));
    } else {
      router.replace('/sign-in');
    }
  }, [isLoading, isAuthenticated, user, router]);

  return null;
}
