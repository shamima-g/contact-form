/**
 * MSW Mock Handlers
 *
 * AUTO-GENERATED from generated-docs/specs/api-spec.yaml
 * by mock-setup-agent. Editable — /api-mock-refresh does smart
 * partial updates and will not overwrite handlers you have
 * customised, as long as the endpoint signature is unchanged.
 *
 * Regenerate with: /api-mock-refresh
 */

import { http, HttpResponse } from 'msw';
import { API_BASE_URL } from '@/lib/utils/constants';
import { seededCredentials } from '@/mocks/data/user';
import { createEnquiry, seededEnquiries } from '@/mocks/data/enquiry';
import { userInfoFor } from '@/mocks/data/identity';
import { readScalarParam, paginate } from '@/mocks/handler-utils';
import type {
  Enquiry,
  ErrorResponse,
  LoginRequest,
  LogoutResponse,
  User,
  UserRole,
} from '@/types/api-generated';

// ---------------------------------------------------------------------------
// Simulated session (BFF cookie-session shape, project.md §Authentication).
//
// Handler resolvers run in the page's main-thread context (MSW browser mode
// forwards intercepted requests to the page via the worker), so they have
// direct access to `document`. `Set-Cookie` is a forbidden response header in
// the Fetch spec and cannot be set via a mocked Response, so the session is
// simulated by writing/reading a real browser cookie directly — this is what
// makes the session survive a page refresh (BR4), not an in-memory variable
// that would reset on reload.
// ---------------------------------------------------------------------------

const SESSION_COOKIE = 'session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24; // simulated 24h session lifetime

function readCookie(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match?.slice(name.length + 1);
}

function setSessionCookie(role: UserRole): void {
  document.cookie = `${SESSION_COOKIE}=${role}; path=/; max-age=${SESSION_MAX_AGE_SECONDS}`;
}

function clearSessionCookie(): void {
  document.cookie = `${SESSION_COOKIE}=; path=/; max-age=0`;
}

/** The current session's authenticated user, or undefined when unauthenticated. */
function currentUser(): User | undefined {
  const role = readCookie(SESSION_COOKIE) as UserRole | undefined;
  if (!role) return undefined;
  try {
    return userInfoFor(role);
  } catch {
    return undefined;
  }
}

function unauthenticated(message = 'No active session.') {
  const body: ErrorResponse = { error: message, code: 'UNAUTHENTICATED' };
  return HttpResponse.json(body, { status: 401 });
}

// ---------------------------------------------------------------------------
// Enquiries dataset — composed from the shared `createEnquiry` factory
// (web/src/mocks/data/enquiry.ts). `seededEnquiries` is the canonical 3-item
// seed (one per category, one per status, per the epic brief's Data Model);
// the extra items below fill out the remaining category/status combinations
// so every enum value used by the list filters has >=2 items to demonstrate
// filtering (Enquiry has 3 categories x 3 statuses = 9-item full grid).
// ---------------------------------------------------------------------------

const ADDITIONAL_ENQUIRIES: readonly Enquiry[] = [
  createEnquiry({
    id: 'enquiry-feedback-inprogress',
    category: 'Feedback',
    status: 'In Progress',
    comment:
      'Really enjoyed the new checkout redesign, though the confirmation email took a while to arrive.',
  }),
  createEnquiry({
    id: 'enquiry-feedback-resolved',
    category: 'Feedback',
    status: 'Resolved',
    comment: 'Thanks for fixing the mobile layout issue I reported last month.',
    replyNote: 'Glad it works well now — thanks for the follow-up.',
  }),
  createEnquiry({
    id: 'enquiry-question-new',
    category: 'Question',
    status: 'New',
    comment: 'What are your standard delivery times for international orders?',
  }),
  createEnquiry({
    id: 'enquiry-question-resolved',
    category: 'Question',
    status: 'Resolved',
    comment: 'Can I change my subscription plan mid-cycle?',
    replyNote: 'Yes — plan changes take effect immediately and are pro-rated.',
  }),
  createEnquiry({
    id: 'enquiry-general-new',
    category: 'General Enquiry',
    status: 'New',
    comment:
      'Just letting you know your website looks great after the new update.',
  }),
  createEnquiry({
    id: 'enquiry-general-inprogress',
    category: 'General Enquiry',
    status: 'In Progress',
    address: '10 Main Road, Durban, 4001',
    comment:
      'Following up on my request from last week regarding account access.',
  }),
];

const ENQUIRIES: readonly Enquiry[] = [
  ...seededEnquiries,
  ...ADDITIONAL_ENQUIRIES,
];

export const handlers = [
  // -- Auth ------------------------------------------------------------------

  http.post(`${API_BASE_URL}/auth/login`, async ({ request }) => {
    let body: Partial<LoginRequest>;
    try {
      body = (await request.json()) as Partial<LoginRequest>;
    } catch {
      const errorBody: ErrorResponse = {
        error: 'Malformed request body.',
        code: 'BAD_REQUEST',
      };
      return HttpResponse.json(errorBody, { status: 400 });
    }

    if (!body.email || !body.password) {
      const errorBody: ErrorResponse = {
        error: 'Email and password are required.',
        code: 'BAD_REQUEST',
      };
      return HttpResponse.json(errorBody, { status: 400 });
    }

    // BR1: generic failure message — never reveals whether the email exists.
    const credential = seededCredentials.find(
      (c) =>
        c.email.toLowerCase() === body.email!.toLowerCase() &&
        c.password === body.password,
    );

    if (!credential) {
      const errorBody: ErrorResponse = {
        error: 'Invalid email or password.',
        code: 'INVALID_CREDENTIALS',
      };
      return HttpResponse.json(errorBody, { status: 401 });
    }

    const user = userInfoFor(credential.user.role);
    setSessionCookie(user.role);
    return HttpResponse.json(user);
  }),

  http.get(`${API_BASE_URL}/auth/userinfo`, () => {
    const user = currentUser();
    if (!user) return unauthenticated();
    return HttpResponse.json(user);
  }),

  http.post(`${API_BASE_URL}/auth/logout`, () => {
    if (!currentUser()) {
      return unauthenticated('No active session to sign out of.');
    }
    clearSessionCookie();
    const body: LogoutResponse = { success: true };
    return HttpResponse.json(body);
  }),

  // -- Enquiries ---------------------------------------------------------------

  http.get(`${API_BASE_URL}/enquiries`, ({ request }) => {
    const user = currentUser();
    if (!user) return unauthenticated();

    const url = new URL(request.url);
    const category = readScalarParam(url, 'category');
    const status = readScalarParam(url, 'status');

    // Role-scoped visibility (BR6 / project.md §Compliance): a Visitor sees
    // only their own submitted enquiries; Support Agent/Admin see the inbox.
    let results: Enquiry[] =
      user.role === 'visitor'
        ? ENQUIRIES.filter((e) => e.ownerUserId === user.id)
        : [...ENQUIRIES];

    if (category) results = results.filter((e) => e.category === category);
    if (status) results = results.filter((e) => e.status === status);

    const { slice, total } = paginate(results, url);
    return HttpResponse.json({ items: slice, total });
  }),

  http.get(`${API_BASE_URL}/enquiries/:id`, ({ params }) => {
    const user = currentUser();
    if (!user) return unauthenticated();

    const id = params.id as string;
    const enquiry = ENQUIRIES.find((e) => e.id === id);
    if (!enquiry) {
      const errorBody: ErrorResponse = {
        error: 'No enquiry with this id exists.',
        code: 'NOT_FOUND',
      };
      return HttpResponse.json(errorBody, { status: 404 });
    }

    if (user.role === 'visitor' && enquiry.ownerUserId !== user.id) {
      const errorBody: ErrorResponse = {
        error: 'Your role does not permit viewing this enquiry.',
        code: 'FORBIDDEN',
      };
      return HttpResponse.json(errorBody, { status: 403 });
    }

    return HttpResponse.json(enquiry);
  }),
];
