/**
 * Inbox — the Support Agent / Admin landing page (R2).
 *
 * Placeholder content for this epic: the auth-rbac-foundation epic delivers only
 * the navigable shell (sign-in, role-based landing, gating). The real triage UI
 * is built by the inbox-triage epic.
 *
 * The route is restricted to Support Agent / Admin by the Story 3 `RouteGuard`
 * (R4 / BR2): a signed-in Visitor opening this URL directly sees an in-page
 * permission-denied banner instead of the content, while staying inside the (app)
 * shell layout (which owns the page's <main> landmark, header nav, and sign-out).
 */
import { RouteGuard } from '@/components/auth/RouteGuard';

export default function InboxPage() {
  return (
    <RouteGuard allowedRoles={['support_agent', 'admin']} pageLabel="inbox">
      <div>
        <h1 className="text-2xl font-bold">Inbox</h1>
        <p className="text-muted-foreground">
          The enquiry inbox will appear here.
        </p>
      </div>
    </RouteGuard>
  );
}
