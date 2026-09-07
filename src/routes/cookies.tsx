import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/routeHead";
import { PublicPage, Section } from "@/components/public/PublicPage";
import { COMPANY } from "@/lib/company";

export const Route = createFileRoute("/cookies")({
  head: pageHead({
    title: "Cookie Policy — SkyTrack",
    description:
      "SkyTrack uses strictly necessary cookies and local storage for sign-in, language and theme only. No advertising or third-party tracking cookies.",
    path: "/cookies",
  }),
  component: CookiesPage,
});

function CookiesPage() {
  return (
    <PublicPage
      crumb="Cookies"
      title="Cookie Policy"
      updated={COMPANY.policyDate}
      intro="SkyTrack sets no advertising or analytics cookies. Everything we store in your browser is required for the product to work."
    >
      <Section heading="What we store">
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Session token</strong> — keeps you signed in. Cleared when you sign out.</li>
          <li><strong>Language and theme</strong> — remembers English or French and light or dark mode.</li>
          <li><strong>Saved table views</strong> — your own column and filter choices on the big tables.</li>
        </ul>
      </Section>

      <Section heading="What we do not do">
        <p>
          No advertising cookies, no cross-site trackers, no third-party analytics pixels and no session
          recording. Because we only use strictly necessary storage, no consent banner is required under
          the ePrivacy Directive or Kenya&apos;s Data Protection Act.
        </p>
      </Section>

      <Section heading="Controlling storage">
        <p>
          You can clear this storage from your browser settings at any time. Doing so signs you out and
          resets language, theme and saved views.
        </p>
      </Section>
    </PublicPage>
  );
}
