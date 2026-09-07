import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/routeHead";
import { PublicPage, Section } from "@/components/public/PublicPage";
import { COMPANY } from "@/lib/company";

export const Route = createFileRoute("/service-terms")({
  head: pageHead({
    title: "Service Levels & Refunds — SkyTrack",
    description:
      "SkyTrack support hours, response-time commitments, service credits, billing terms and the refund policy for subscriptions and trials.",
    path: "/service-terms",
  }),
  component: ServiceTermsPage,
});

function ServiceTermsPage() {
  return (
    <PublicPage
      crumb="Service & refunds"
      title="Service Levels & Refunds"
      updated={COMPANY.policyDate}
      intro="What you can expect from us on support, uptime and money — written plainly, with no small print you have to hunt for."
    >
      <Section heading="Support and response times">
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>AOG or platform down:</strong> first response within 1 hour, 24/7.</li>
          <li><strong>Operational blocker:</strong> first response within 4 working hours.</li>
          <li><strong>Everything else:</strong> first response within {COMPANY.responseTime}.</li>
        </ul>
        <p>Support hours: {COMPANY.supportHours}. Raise tickets in-app or email {COMPANY.supportEmail}.</p>
      </Section>

      <Section heading="Uptime and service credits">
        <p>
          We target 99.5% monthly availability. If we fall below it, you may claim a service credit of
          10% of that month&apos;s fee for each full percentage point missed, up to 50%. Claims are made
          within 30 days of the affected month.
        </p>
      </Section>

      <Section heading="Billing">
        <p>
          Subscriptions are billed monthly or annually in advance per organisation. Fees are quoted
          exclusive of VAT. Invoices are due 30 days from issue.
        </p>
      </Section>

      <Section heading="Refunds">
        <ul className="list-disc pl-5 space-y-1">
          <li>Pilot and trial periods are free; nothing to refund.</li>
          <li>Annual plans: pro-rata refund of unused full months if you cancel because we materially breached these terms.</li>
          <li>Monthly plans: cancel any time before the next renewal date; the current month is not refunded.</li>
          <li>Duplicate or mistaken charges are refunded in full within 10 working days.</li>
        </ul>
      </Section>

      <Section heading="Leaving">
        <p>
          You can export aircraft, flight, crew, maintenance, carbon and audit records to CSV or PDF at
          any time. On termination we provide a final export on request and delete your data as described
          in the <a href="/privacy" className="underline">privacy policy</a>.
        </p>
      </Section>
    </PublicPage>
  );
}
