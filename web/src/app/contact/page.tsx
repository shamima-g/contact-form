/**
 * Contact form — the Visitor's landing page (R2).
 *
 * Placeholder for this epic: the auth-rbac-foundation epic delivers only the
 * navigable shell (sign-in, role-based landing, gating). The real enquiry
 * submission UI is built by the visitor-enquiries epic; the route guard that
 * protects this page is added in Story 3.
 */
export default function ContactPage() {
  return (
    <main className="container mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold">Contact us</h1>
      <p className="text-muted-foreground">
        The contact form will appear here.
      </p>
    </main>
  );
}
