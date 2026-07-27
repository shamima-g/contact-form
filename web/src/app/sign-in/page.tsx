'use client';

/**
 * Sign-in page (Story 1) — the single entry point into the app while signed out.
 *
 * Composes the form from Shadcn primitives (Card / Label / Input / Button /
 * Alert). Credentials go through the SessionProvider's `signIn`, which calls the
 * simulated BFF via the API client. On success the user is redirected to their
 * role's landing page (R2); on failure a single GENERIC error surfaces that never
 * reveals whether the email exists (BR1).
 */

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import { useSession } from '@/lib/auth/session';
import { landingPathForRole } from '@/lib/auth/permissions';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

// BR1: one fixed, generic message for every failure — it must not hint at
// whether the account exists or echo what the user typed.
const GENERIC_SIGN_IN_ERROR =
  'We could not sign you in. Check your email and password and try again.';

export default function SignInPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, signIn } = useSession();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Already signed in (e.g. navigated straight to /sign-in) — send them on to
  // their landing page instead of showing the form again.
  useEffect(() => {
    if (!isLoading && isAuthenticated && user) {
      router.replace(landingPathForRole(user.role));
    }
  }, [isLoading, isAuthenticated, user, router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const signedIn = await signIn({ email, password });
      router.replace(landingPathForRole(signedIn.role));
    } catch {
      setError(GENERIC_SIGN_IN_ERROR);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-8">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <h1 className="text-2xl font-semibold leading-none tracking-tight">
            Sign in
          </h1>
          <CardDescription>
            Sign in to your account to continue.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>
            {error !== null && (
              <Alert variant="destructive">
                <AlertTitle>Sign-in failed</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
