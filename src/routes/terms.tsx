import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/routeHead";
import { PublicPage, Section } from "@/components/public/PublicPage";
import { COMPANY } from "@/lib/company";

export const Route = createFileRoute("/terms")({
  head: pageHead({
    title: "Terms of Service — SkyTrack",
    description:
      "The agreement covering use of SkyTrack: accounts, acceptable use, operator responsibility for airworthiness decisions, availability and liability.",
    path: "/terms",
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <PublicPage
      crumb="Terms"
      title="Terms of Service"
      updated={COMPANY.policyDate}
      intro={`These terms govern access to SkyTrack, provided by ${COMPANY.legalName}. By signing in you accept them on behalf of your organisation.`}
    >
      <Section heading="Accounts and access">
        <p>
          Access is granted per named user by your organisation administrator. Accounts must not be
          shared. You are responsible for keeping credentials secure and for telling us promptly if an
          account should be revoked.
        </p>
      </Section>

      <Section heading="Your data">
        <p>
          You own the operational data you enter. We process it only to deliver the service, as set out
          in the <a href="/privacy" className="underline">privacy policy</a>. You may export your data at
          any time from the reporting and audit pages.
        </p>
      </Section>

      <Section heading="Decision support, not authority">
        <p>
          SkyTrack provides predictions, duty-time calculations, maintenance forecasts and carbon
          estimates as decision support. Final responsibility for airworthiness releases, crew rostering
          legality, dispatch and regulatory filings remains with your accountable manager and licensed
          personnel. We do not act as a design organisation, maintenance organisation or air operator.
        </p>
      </Section>

      <Section heading="Acceptable use">
        <ul className="list-disc pl-5 space-y-1">
          <li>Do not attempt to access another organisation&apos;s data.</li>
          <li>Do not resell, sublicense or reverse engineer the platform without written agreement.</li>
          <li>Do not upload unlawful content or personal data you have no basis to process.</li>
        </ul>
      </Section>

      <Section heading="Availability">
        <p>
          Target availability is 99.5% monthly, excluding scheduled maintenance announced at least 48
          hours in advance. Live status is published on our{" "}
          <a href="/status" className="underline">status page</a>.
        </p>
      </Section>

      <Section heading="Third-party data">
        <p>
          Live traffic, weather and reference data come from third parties listed on our{" "}
          <a href="/data-sources" className="underline">data sources page</a>. We pass those feeds through
          with attribution and cannot guarantee their accuracy or continuity.
        </p>
      </Section>

      <Section heading="Term, suspension and liability">
        <p>
          Either party may terminate with 30 days&apos; written notice. We may suspend access for
          non-payment or a security risk. To the extent permitted by law, our aggregate liability is
          limited to the fees paid in the 12 months before the claim. Nothing limits liability that
          cannot lawfully be limited.
        </p>
      </Section>

      <Section heading="Governing law">
        <p>These terms are governed by the laws of Kenya, with courts in Nairobi having jurisdiction.</p>
      </Section>
    </PublicPage>
  );
}
