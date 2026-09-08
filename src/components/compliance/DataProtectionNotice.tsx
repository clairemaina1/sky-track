import { ShieldCheck } from "lucide-react";

/**
 * Shown wherever personal or operational data is entered or imported.
 * Kenya Data Protection Act, 2019 (ss. 25, 28, 30) and GDPR Arts. 5, 6, 30.
 */
export function DataProtectionNotice({ scope = "operational and crew records" }: { scope?: string }) {
  return (
    <div
      className="flex items-start gap-2 p-3 border text-[11px] leading-relaxed text-secondary-fg"
      style={{ borderColor: "var(--border-subtle)", borderRadius: 3 }}
    >
      <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" style={{ color: "var(--accent-primary)" }} />
      <p>
        <span className="font-display uppercase tracking-[0.14em] text-primary-fg">Data protection</span> — {scope} are
        processed only for flight-safety and regulatory purposes, kept inside your organisation by row-level access
        rules, logged in the tamper-evident audit trail, and retained for the statutory period before deletion. Upload
        only data you are lawfully entitled to share. Complies with the Kenya Data Protection Act 2019 and the GDPR
        (lawful basis: legal obligation and legitimate interest in aviation safety).
      </p>
    </div>
  );
}
