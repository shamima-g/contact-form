/**
 * Inbox — the Support Agent / Admin landing page (R2).
 *
 * Placeholder for this epic: the auth-rbac-foundation epic delivers only the
 * navigable shell (sign-in, role-based landing, gating). The real triage UI is
 * built by the inbox-triage epic; the route guard that restricts this page to
 * Support Agent / Admin is added in Story 3. Rendered inside the (app) shell
 * layout, which owns the page's <main> landmark, header nav, and sign-out control.
 */
export default function InboxPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold">Inbox</h1>
      <p className="text-muted-foreground">
        The enquiry inbox will appear here.
      </p>
    </div>
  );
}
