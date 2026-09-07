import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/routeHead";
import { PublicPage, Section } from "@/components/public/PublicPage";
import { COMPANY } from "@/lib/company";

export const Route = createFileRoute("/privacy")({
  head: pageHead({
    title: "Privacy Policy — SkyTrack",
    description:
      "How SkyTrack collects, stores and protects operator, crew and flight data, including retention periods, sub-processors and your rights.",
    path: "/privacy",
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <PublicPage
      crumb="Privacy"
      title="Privacy Policy"
      updated={COMPANY.policyDate}
      intro={`${COMPANY.legalName} operates SkyTrack, an aviation operations platform. This policy explains what data we hold, why we hold it and how long we keep it.`}
    >
      <Section heading="Who we are">
        <p>
          {COMPANY.legalName}, {COMPANY.address}. Data protection contact:{" "}
          <a href={`mailto:${COMPANY.privacyEmail}`} className="underline">{COMPANY.privacyEmail}</a>.
        </p>
      </Section>

      <Section heading="What we collect">
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Account data:</strong> name, work email, organisation and role. Used to sign you in and decide what you may see.</li>
          <li><strong>Operational data you enter:</strong> aircraft, flights, crew rosters, maintenance work orders, cargo waybills and logbook entries.</li>
          <li><strong>Technical data:</strong> session tokens, error reports and request logs needed to keep the service running and secure.</li>
        </ul>
        <p>We do not collect data we do not need, and we do not sell data to anyone.</p>
      </Section>

      <Section heading="Why we process it">
        <p>
          To provide the service you have contracted for, to enforce access controls between operators,
          to meet aviation record-keeping expectations (ICAO Annex 6, EASA ORO.FTL duty records), and to
          secure the platform. Our legal bases are contract performance and legitimate interest; where
          consent is required we ask for it explicitly.
        </p>
      </Section>

      <Section heading="Separation between operators">
        <p>
          Every record carries an organisation identifier and is protected by row-level security in the
          database. One operator cannot read another operator&apos;s aircraft, crew, cargo or documents,
          and neither can our AI assistant, which is scoped to the signed-in user&apos;s organisation.
        </p>
      </Section>

      <Section heading="Sub-processors">
        <ul className="list-disc pl-5 space-y-1">
          <li>Supabase — managed Postgres database, authentication and file storage.</li>
          <li>Cloudflare — application hosting and edge delivery.</li>
          <li>Google (Gemini via our AI gateway) — powers the in-app assistant. Prompts are not used to train public models.</li>
        </ul>
      </Section>

      <Section heading="Retention">
        <p>
          Operational records are retained for the life of your subscription and for 24 months afterwards
          unless you ask us to delete them sooner, or unless a longer period is required by your regulator.
          Account records are deleted within 30 days of a written deletion request.
        </p>
      </Section>

      <Section heading="Your rights">
        <p>
          You may request access, correction, export or deletion of your personal data, and object to
          processing. Write to <a href={`mailto:${COMPANY.privacyEmail}`} className="underline">{COMPANY.privacyEmail}</a>;
          we respond within {COMPANY.responseTime}.
        </p>
      </Section>

      <Section heading="Security">
        <p>
          Data is encrypted in transit (TLS 1.3) and at rest (AES-256). Access is role-based, audited,
          and reviewed. Details are on our <a href="/trust" className="underline">trust page</a>.
        </p>
      </Section>
    </PublicPage>
  );
}
