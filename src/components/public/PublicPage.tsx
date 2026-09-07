import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { SkytrackLogo } from "@/components/brand/SkytrackLogo";

/**
 * Shared frame for public (signed-out) pages: skip link, breadcrumb trail,
 * a single H1, and a footer with the internal links every launch checklist
 * expects. Keeps legal + marketing pages visually consistent with the app.
 */
export function PublicPage({
  title,
  intro,
  updated,
  crumb,
  children,
}: {
  title: string;
  intro?: string;
  updated?: string;
  crumb: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-app text-primary-fg">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-panel focus:px-3 focus:py-2">
        Skip to content
      </a>

      <header className="border-b" style={{ borderColor: "var(--border-subtle)" }}>
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <Link to="/" aria-label="SkyTrack home" className="flex items-center gap-2">
            <SkytrackLogo variant="lockup" size={28} />
          </Link>
          <Link to="/login" className="text-sm underline underline-offset-4">
            Sign in
          </Link>
        </div>
      </header>

      <nav aria-label="Breadcrumb" className="max-w-4xl mx-auto px-6 pt-6">
        <ol className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-secondary-fg">
          <li><Link to="/" className="hover:text-primary-fg">Home</Link></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-primary-fg">{crumb}</li>
        </ol>
      </nav>

      <main id="main" className="max-w-4xl mx-auto px-6 py-8 pb-16">
        <h1 className="font-display text-3xl tracking-[0.12em] uppercase">{title}</h1>
        {updated && (
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-secondary-fg mt-2">
            Last updated {updated}
          </p>
        )}
        {intro && <p className="text-secondary-fg leading-relaxed mt-4 max-w-2xl">{intro}</p>}
        <div className="mt-8 space-y-8 leading-relaxed">{children}</div>
      </main>

      <footer className="border-t" style={{ borderColor: "var(--border-subtle)" }}>
        <div className="max-w-4xl mx-auto px-6 py-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-secondary-fg">
          <Link to="/faq" className="hover:text-primary-fg">FAQ</Link>
          <Link to="/contact" className="hover:text-primary-fg">Contact</Link>
          <Link to="/privacy" className="hover:text-primary-fg">Privacy</Link>
          <Link to="/terms" className="hover:text-primary-fg">Terms</Link>
          <Link to="/cookies" className="hover:text-primary-fg">Cookies</Link>
          <Link to="/service-terms" className="hover:text-primary-fg">Service &amp; refunds</Link>
          <Link to="/trust" className="hover:text-primary-fg">Trust &amp; security</Link>
          <Link to="/data-sources" className="hover:text-primary-fg">Data sources</Link>
          <Link to="/status" className="hover:text-primary-fg">Status</Link>
        </div>
      </footer>
    </div>
  );
}

export function Section({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="font-display text-lg uppercase tracking-[0.1em] mb-2">{heading}</h2>
      <div className="text-sm text-secondary-fg space-y-3">{children}</div>
    </section>
  );
}
