'use client';

/**
 * Authenticated app shell (Story 2) — the layout every signed-in page renders
 * inside. It provides:
 *
 *  - Role-aware navigation (R3, the epic's action-hiding surface): a Visitor sees
 *    no inbox navigation; a Support Agent or Admin does. Hiding the link is only a
 *    UX affordance — the enforcement boundary is the route guard (Story 3, BR2).
 *  - A sign-out control (R5/BR5) visible for every signed-in role that clears the
 *    simulated session and returns the user to sign-in.
 *  - Re-gating on navigation: once session hydration settles, an unauthenticated
 *    user is bounced to /sign-in, and protected content is never painted before the
 *    guard has settled (NFR-2, no flash of unauthorized content).
 *  - A back/forward-cache guard: if the browser restores this page from bfcache
 *    (e.g. the Back button after sign-out), force a fresh load so the session is
 *    re-evaluated and no stale role leaks through (BR5).
 */

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { useSession } from '@/lib/auth/session';
import { canAccessInbox } from '@/lib/auth/permissions';
import { Button } from '@/components/ui/button';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, signOut } = useSession();

  // Re-gate on every navigation into the shell (BR2): once hydration has settled,
  // an unauthenticated user is returned to sign-in rather than shown the shell.
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/sign-in');
    }
  }, [isLoading, isAuthenticated, router]);

  // bfcache guard (BR5 / AC-4): a page restored from the back/forward cache is not
  // re-executed, so a signed-out user pressing Back could otherwise see the cached
  // shell. Forcing a reload re-runs session hydration, which now 401s and re-gates.
  useEffect(() => {
    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        window.location.reload();
      }
    }
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  async function handleSignOut() {
    await signOut();
    router.replace('/sign-in');
  }

  // Don't paint protected content before the guard has resolved (NFR-2): while
  // hydrating, or once known-unauthenticated (redirect in flight), render nothing.
  if (isLoading || !isAuthenticated || user === null) {
    return null;
  }

  const showInbox = canAccessInbox(user.role);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-border bg-background">
        <div className="container mx-auto flex items-center justify-between gap-4 px-4 py-3">
          <nav aria-label="Main" className="flex items-center gap-4">
            <span className="font-semibold">Contact &amp; Enquiries</span>
            <Link
              href="/contact"
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              Contact
            </Link>
            {showInbox && (
              <Link
                href="/inbox"
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                Inbox
              </Link>
            )}
          </nav>
          <Button variant="outline" size="sm" onClick={handleSignOut}>
            Sign out
          </Button>
        </div>
      </header>
      <main className="container mx-auto flex-1 px-4 py-8">{children}</main>
    </div>
  );
}
