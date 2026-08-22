import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/routeHead";
import { DATA_SOURCES } from "@/lib/data-sources";

export const Route = createFileRoute("/data-sources")({
  head: pageHead({
    title: "SkyTrack — Data Sources & Provenance",
    description:
      "Every dataset behind SkyTrack: OpenSky ADS-B, OurAirports, NOAA METAR, ICAO CORSIA emission factors, ICAO Annex 6 and EASA FTL duty tables — cited with licence and refresh cadence.",
    path: "/data-sources",
  }),
  component: DataSourcesPage,
});

function DataSourcesPage() {
  return (
    <div className="min-h-screen bg-app text-primary-fg">
      <div className="max-w-4xl mx-auto px-6 py-14">
        <h1 className="font-display text-3xl tracking-[0.14em] uppercase mb-3">Data Sources</h1>
        <p className="text-secondary-fg max-w-2xl leading-relaxed mb-10">
          SkyTrack does not invent aviation data. Live traffic, weather, airport reference data and
          every regulatory constant come from published, verifiable sources. Each entry below states
          what it feeds, its licence, and how often it refreshes.
        </p>

        <div className="border divide-y" style={{ borderColor: "var(--border-subtle)" }}>
          {DATA_SOURCES.map((s) => (
            <article key={s.id} className="p-5 sm:p-6" style={{ borderColor: "var(--border-subtle)" }}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-base uppercase tracking-[0.1em]">{s.name}</h2>
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-secondary-fg">
                  {s.cadence}
                </span>
              </div>
              <div className="font-mono text-[11px] text-secondary-fg mt-1">{s.publisher}</div>
              <p className="text-sm mt-3 leading-relaxed">{s.usedFor}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-secondary-fg">
                <span>{s.licence}</span>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="underline hover:text-primary-fg"
                >
                  Reference
                </a>
              </div>
            </article>
          ))}
        </div>

        <p className="text-[11px] text-secondary-fg mt-8 leading-relaxed">
          Demo organisations are clearly labelled inside the app; production tenants only ever see
          their own records under row-level security.
        </p>
      </div>
    </div>
  );
}
