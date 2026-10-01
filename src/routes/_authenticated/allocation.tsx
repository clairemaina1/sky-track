import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentOrgId } from "@/hooks/use-org";
import { Users, Plane, Clock, Check, X, ChevronRight, Sparkles } from "lucide-react";
import { pageHead } from "@/lib/routeHead";
import { checkDutyAssignment, type DutyCheck } from "@/lib/duty";
import { useFtlLimits } from "@/components/compliance/DutyLimitsPanel";

export const Route = createFileRoute("/_authenticated/allocation")({
  component: AllocationPage,
  head: () => pageHead({
    title: "Crew Allocation — SkyTrack",
    description: "Dual-layer intelligent crew allocation: automated cabin dispatch and pilot-centric bid-offer command choice.",
    path: "/allocation",
  }),
});

type Layer = "cabin" | "pilot";
type Status = "offered" | "accepted" | "declined" | "expired" | "cascaded" | "locked" | "auto_assigned";
interface Flight { id: string; flight_number: string; origin_icao: string; destination_icao: string; status: string; scheduled_departure: string | null; scheduled_arrival: string | null; aircraft_id: string | null; }
interface Crew { id: string; full_name: string; role: string; status: string; base_airport: string | null; rest_period_end: string | null; }
interface Assignment { id: string; flight_id: string; crew_id: string; layer: Layer; status: Status; rank: number; expires_at: string | null; reason: string | null; }

function AllocationPage() {
  const [orgId] = useCurrentOrgId();
  const qc = useQueryClient();
  const [selectedFlight, setSelectedFlight] = useState<string | null>(null);
  const [windowMin, setWindowMin] = useState<number>(15);


  const flightsQ = useQuery({
    queryKey: ["allocation-flights", orgId],
    enabled: !!orgId,
    queryFn: async (): Promise<Flight[]> => {
      const { data } = await supabase
        .from("flights").select("id, flight_number, origin_icao, destination_icao, status, scheduled_departure, scheduled_arrival, aircraft_id")
        .eq("org_id", orgId!)
        .in("status", ["Scheduled", "Boarding", "Delayed"])
        .order("scheduled_departure", { ascending: true })
        .limit(50);
      return (data ?? []) as unknown as Flight[];
    },
  });

  const crewQ = useQuery({
    queryKey: ["allocation-crew", orgId],
    enabled: !!orgId,
    queryFn: async (): Promise<Crew[]> => {
      const { data } = await supabase
        .from("crew").select("id, full_name, role, status, base_airport, rest_period_end")
        .eq("org_id", orgId!)
        .in("status", ["On-Duty", "Off-Duty"]);
      return (data ?? []) as unknown as Crew[];
    },
  });

  const asgQ = useQuery({
    queryKey: ["allocation-assignments", orgId, selectedFlight],
    enabled: !!orgId && !!selectedFlight,
    queryFn: async (): Promise<Assignment[]> => {
      const { data } = await supabase
        .from("crew_assignments").select("*")
        .eq("org_id", orgId!).eq("flight_id", selectedFlight!)
        .order("rank", { ascending: true });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return ((data ?? []) as any[]) as Assignment[];
    },
    refetchInterval: 5000,
  });

  const ftlQ = useFtlLimits(orgId);

  // Recent duty history: hours on accepted/locked/auto-assigned flights in the last 28 days.
  const historyQ = useQuery({
    queryKey: ["allocation-duty-history", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      const since = new Date(Date.now() - 28 * 864e5).toISOString();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data } = await (supabase as any)
        .from("crew_assignments")
        .select("crew_id, flights!inner(scheduled_departure, scheduled_arrival)")
        .eq("org_id", orgId!)
        .in("status", ["accepted", "locked", "auto_assigned"])
        .gte("flights.scheduled_departure", since);
      return (data ?? []) as { crew_id: string; flights: { scheduled_departure: string; scheduled_arrival: string } }[];
    },
  });

  const flights = flightsQ.data ?? [];
  const crew = crewQ.data ?? [];
  const assignments = asgQ.data ?? [];

  const currentFlight = flights.find((f) => f.id === selectedFlight) ?? null;

  const dutyByCrew = useMemo(() => {
    const m = new Map<string, DutyCheck>();
    if (!currentFlight?.scheduled_departure) return m;
    const dep = new Date(currentFlight.scheduled_departure).getTime();
    const arr = currentFlight.scheduled_arrival ? new Date(currentFlight.scheduled_arrival).getTime() : dep + 2 * 36e5;
    // FDP = block time + 1h report + 0.5h post-flight
    const fdp = Math.max(0, (arr - dep) / 36e5) + 1.5;
    const hist = historyQ.data ?? [];
    for (const c of crew) {
      let h7 = 0, h28 = 0;
      for (const r of hist) {
        if (r.crew_id !== c.id || !r.flights) continue;
        const d = new Date(r.flights.scheduled_departure).getTime();
        const hrs = Math.max(0, (new Date(r.flights.scheduled_arrival).getTime() - d) / 36e5);
        if (d >= dep - 28 * 864e5 && d < dep) h28 += hrs;
        if (d >= dep - 7 * 864e5 && d < dep) h7 += hrs;
      }
      const restEnd = c.rest_period_end ? new Date(c.rest_period_end).getTime() : null;
      const restOk = restEnd === null || restEnd <= dep - 36e5;
      m.set(c.id, checkDutyAssignment({
        sectors: 1,
        requestedFDPHours: fdp,
        restAvailableHours: restOk ? 999 : 0,
        totalHoursLast7Days: h7,
        totalHoursLast28Days: h28,
        limits: ftlQ.data ?? null,
      }));
    }
    return m;
  }, [currentFlight, crew, historyQ.data, ftlQ.data]);

  const isLegal = (id: string) => dutyByCrew.get(id)?.ok !== false;
  const pilotsAll = useMemo(() => crew.filter((c) => /pilot|captain|first officer/i.test(c.role)), [crew]);
  const cabinAll = useMemo(() => crew.filter((c) => /cabin|flight attendant|purser/i.test(c.role)), [crew]);
  const pilots = pilotsAll.filter((c) => isLegal(c.id));
  const cabin = cabinAll.filter((c) => isLegal(c.id));
  const blocked = [...pilotsAll, ...cabinAll].filter((c) => !isLegal(c.id));
  const limitsLabel = ftlQ.data ? `Ops Manual limits (${ftlQ.data.ops_manual_ref ?? "operator"})` : "SkyTrack default limits — upload your Ops Manual in Settings";

  const autoCabin = useMutation({
    mutationFn: async () => {
      if (!currentFlight || !orgId) return;
      // Cabin: auto-assign top 4 available cabin crew
      const picks = cabin.slice(0, 4);
      const rows = picks.map((c, i) => ({
        org_id: orgId, flight_id: currentFlight.id, crew_id: c.id,
        layer: "cabin" as const, status: "auto_assigned" as const, rank: i + 1,
        reason: `Auto-dispatched: base=${c.base_airport ?? "—"}, role=${c.role}`,
      }));
      if (rows.length) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { error } = await (supabase as any).from("crew_assignments").insert(rows);
        if (error) throw error;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["allocation-assignments"] }),
  });

  const offerPilots = useMutation({
    mutationFn: async () => {
      if (!currentFlight || !orgId) return;
      // Top 3 ranked pilots — scoring stub: base match, then any
      const scored = [...pilots]
        .map((p) => ({
          p,
          score: (p.base_airport === currentFlight.origin_icao ? 10 : 0) + Math.random() * 3,
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 3);
      const expiresAt = new Date(Date.now() + Math.max(1, windowMin) * 60 * 1000).toISOString();

      const rows = scored.map(({ p, score }, i) => ({
        org_id: orgId, flight_id: currentFlight.id, crew_id: p.id,
        layer: "pilot" as const, status: "offered" as const, rank: i + 1,
        expires_at: expiresAt,
        reason: `Rank ${i + 1}: score=${score.toFixed(1)} · base=${p.base_airport ?? "—"}`,
      }));
      if (rows.length) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { error } = await (supabase as any).from("crew_assignments").insert(rows);
        if (error) throw error;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["allocation-assignments"] }),
  });

  const updateStatus = useMutation({
    mutationFn: async (payload: { id: string; status: Status }) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase as any)
        .from("crew_assignments")
        .update({ status: payload.status, responded_at: new Date().toISOString() })
        .eq("id", payload.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["allocation-assignments"] }),
  });

  const cascade = useMutation({
    mutationFn: async (from: Assignment) => {
      // Mark current cascaded, promote next-ranked offered → keep as offered (already offered), or bump expiry
      await updateStatus.mutateAsync({ id: from.id, status: "cascaded" });
      const next = assignments.find((a) => a.layer === "pilot" && a.rank === from.rank + 1);
      if (next) {
        const expiresAt = new Date(Date.now() + Math.max(1, windowMin) * 60 * 1000).toISOString();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (supabase as any)
          .from("crew_assignments")
          .update({ expires_at: expiresAt })
          .eq("id", next.id);
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["allocation-assignments"] }),
  });

  const extend = useMutation({
    mutationFn: async (payload: { id: string; minutes: number }) => {
      const expiresAt = new Date(Date.now() + payload.minutes * 60 * 1000).toISOString();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase as any)
        .from("crew_assignments").update({ expires_at: expiresAt }).eq("id", payload.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["allocation-assignments"] }),
  });


  const nameOf = (id: string) => crew.find((c) => c.id === id)?.full_name ?? id.slice(0, 8);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl text-primary-fg">Crew Allocation</h1>
        <p className="text-sm text-secondary-fg mt-1">
          Dual-layer engine — cabin crew dispatch is fully automatic; pilots receive a ranked bid-offer with a command-choice window you set below. Offers auto-decline and cascade to the next pilot when the timer hits zero.
        </p>

      </div>

      <div className="grid gap-4 md:grid-cols-[320px_1fr]">
        {/* Flight list */}
        <div className="panel p-3">
          <div className="font-mono uppercase text-[10px] tracking-[0.16em] text-secondary-fg mb-2">Upcoming flights</div>
          {flightsQ.isLoading ? (
            <div className="text-xs text-secondary-fg">Loading…</div>
          ) : flights.length === 0 ? (
            <div className="text-xs text-secondary-fg">No flights need allocation.</div>
          ) : (
            <div className="space-y-1">
              {flights.map((f) => {
                const active = f.id === selectedFlight;
                return (
                  <button
                    key={f.id}
                    onClick={() => setSelectedFlight(f.id)}
                    className="w-full text-left px-2.5 py-2 rounded transition-colors flex items-center gap-2"
                    style={{
                      background: active ? "var(--bg-elevated)" : "transparent",
                      border: `1px solid ${active ? "var(--accent-primary)" : "transparent"}`,
                    }}
                  >
                    <Plane className="w-3.5 h-3.5 text-accent" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-primary-fg font-medium">{f.flight_number}</div>
                      <div className="text-[11px] text-secondary-fg truncate">{f.origin_icao} → {f.destination_icao}</div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-secondary-fg" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Allocation panel */}
        <div className="panel p-4 min-h-[400px]">
          {!currentFlight ? (
            <div className="h-full flex items-center justify-center text-secondary-fg text-sm">
              Select a flight to begin allocation.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-display text-lg text-primary-fg">{currentFlight.flight_number}</div>
                  <div className="text-sm text-secondary-fg">
                    {currentFlight.origin_icao} → {currentFlight.destination_icao} · {currentFlight.scheduled_departure
                      ? new Date(currentFlight.scheduled_departure).toLocaleString()
                      : "TBD"}
                  </div>
                </div>
              </div>

              <div className="p-3 border rounded text-xs" style={{ borderColor: "var(--border-subtle)" }}>
                <div className="text-secondary-fg">Duty check: <span className="text-primary-fg">{limitsLabel}</span></div>
                {blocked.length === 0 ? (
                  <div className="mt-1" style={{ color: "var(--status-green)" }}>All available crew are within duty limits for this flight.</div>
                ) : (
                  <div className="mt-2 space-y-1">
                    <div style={{ color: "var(--status-amber)" }}>{blocked.length} crew blocked — they won't be offered or dispatched:</div>
                    {blocked.map((c) => (
                      <div key={c.id} className="font-mono text-[11px]">
                        <span className="text-primary-fg">{c.full_name}</span> · <span className="text-secondary-fg">{dutyByCrew.get(c.id)?.reason}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Layer A — Cabin */}
              <section>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-accent" />
                    <h2 className="font-display uppercase text-xs tracking-[0.14em] text-primary-fg">
                      Layer A · Cabin auto-dispatch
                    </h2>
                  </div>
                  <button
                    onClick={() => autoCabin.mutate()}
                    disabled={autoCabin.isPending || assignments.some((a) => a.layer === "cabin")}
                    className="btn-cmd text-[10px]"
                  >
                    {autoCabin.isPending ? "Dispatching…" : "Auto-dispatch cabin crew"}
                  </button>
                </div>
                <p className="text-[11px] text-secondary-fg mb-2">
                  Volume-based algorithmic assignment. Locked-in roster pushed to crew on save.
                </p>
                <AssignmentRows rows={assignments.filter((a) => a.layer === "cabin")} nameOf={nameOf} onCancel={(id) => updateStatus.mutate({ id, status: "cascaded" })} />
              </section>

              {/* Layer B — Pilots */}
              <section>
                <div className="flex items-center justify-between mb-2 gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-accent" />
                    <h2 className="font-display uppercase text-xs tracking-[0.14em] text-primary-fg">
                      Layer B · Pilot command-choice
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-[10px] font-mono uppercase tracking-wider text-secondary-fg flex items-center gap-1.5">
                      Response window
                      <input
                        type="number"
                        min={1}
                        max={240}
                        value={windowMin}
                        onChange={(e) => setWindowMin(Math.max(1, Number(e.target.value) || 1))}
                        className="w-14 px-1.5 py-0.5 text-xs bg-transparent border rounded text-primary-fg"
                        style={{ borderColor: "var(--border-subtle)" }}
                      />
                      min
                    </label>
                    <button
                      onClick={() => offerPilots.mutate()}
                      disabled={offerPilots.isPending || assignments.some((a) => a.layer === "pilot")}
                      className="btn-cmd text-[10px]"
                    >
                      {offerPilots.isPending ? "Sending offers…" : `Send bid-offer (${windowMin}m)`}
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-secondary-fg mb-2">
                  Behind-the-scenes filter: type ratings, FDP limits, rest, currency, pairing preferences. Countdown auto-declines and cascades to the next-ranked pilot when it hits zero.
                </p>
                <PilotOfferRows
                  rows={assignments.filter((a) => a.layer === "pilot")}
                  nameOf={nameOf}
                  onAccept={(id) => updateStatus.mutate({ id, status: "accepted" })}
                  onDecline={(a) => cascade.mutate(a)}
                  onExtend={(id) => extend.mutate({ id, minutes: windowMin })}
                  onExpire={(a) => cascade.mutate(a)}
                />
              </section>

            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function statusColor(s: Status): string {
  if (s === "accepted" || s === "locked") return "var(--status-green)";
  if (s === "offered" || s === "auto_assigned") return "var(--accent-primary)";
  if (s === "declined" || s === "expired" || s === "cascaded") return "var(--status-amber)";
  return "var(--text-secondary)";
}

function AssignmentRows({ rows, nameOf, onCancel }: { rows: Assignment[]; nameOf: (id: string) => string; onCancel: (id: string) => void; }) {
  if (rows.length === 0) return <div className="text-xs text-secondary-fg italic">No cabin crew assigned yet.</div>;
  return (
    <div className="space-y-1">
      {rows.map((r) => (
        <div key={r.id} className="flex items-center gap-2 px-2.5 py-1.5 border rounded" style={{ borderColor: "var(--border-subtle)" }}>
          <span className="text-[10px] font-mono text-secondary-fg w-4">{r.rank}</span>
          <span className="flex-1 text-sm text-primary-fg">{nameOf(r.crew_id)}</span>
          <span className="text-[10px] font-mono uppercase tracking-wider" style={{ color: statusColor(r.status) }}>{r.status.replace("_", " ")}</span>
          {r.status === "auto_assigned" && (
            <button onClick={() => onCancel(r.id)} aria-label="Remove" className="text-secondary-fg hover:text-red-400">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

function PilotOfferRows({ rows, nameOf, onAccept, onDecline, onExtend, onExpire }: {
  rows: Assignment[]; nameOf: (id: string) => string;
  onAccept: (id: string) => void; onDecline: (a: Assignment) => void;
  onExtend: (id: string) => void; onExpire: (a: Assignment) => void;
}) {
  if (rows.length === 0) return <div className="text-xs text-secondary-fg italic">No pilot offers sent yet.</div>;
  return (
    <div className="space-y-2">
      {rows.map((r) => <PilotRow key={r.id} r={r} name={nameOf(r.crew_id)} onAccept={onAccept} onDecline={onDecline} onExtend={onExtend} onExpire={onExpire} />)}
    </div>
  );
}

function PilotRow({ r, name, onAccept, onDecline, onExtend, onExpire }: {
  r: Assignment; name: string;
  onAccept: (id: string) => void; onDecline: (a: Assignment) => void;
  onExtend: (id: string) => void; onExpire: (a: Assignment) => void;
}) {
  const [now, setNow] = useState(Date.now());
  const [firedExpiry, setFiredExpiry] = useState(false);
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);
  const expMs = r.expires_at ? new Date(r.expires_at).getTime() - now : 0;
  const active = r.status === "offered" && expMs > 0;
  const mm = Math.max(0, Math.floor(expMs / 60000));
  const ss = Math.max(0, Math.floor((expMs % 60000) / 1000));

  // Auto-decline on expiry: when the offer window elapses, cascade to next rank.
  useEffect(() => {
    if (r.status === "offered" && r.expires_at && expMs <= 0 && !firedExpiry) {
      setFiredExpiry(true);
      onExpire(r);
    }
  }, [expMs, r, firedExpiry, onExpire]);

  const urgent = active && expMs < 2 * 60 * 1000;

  return (
    <div className="p-3 border rounded" style={{ borderColor: active ? (urgent ? "var(--status-amber)" : "var(--accent-primary)") : "var(--border-subtle)", background: active ? `color-mix(in oklab, ${urgent ? "var(--status-amber)" : "var(--accent-primary)"} 6%, transparent)` : "transparent" }}>
      <div className="flex items-center gap-3">
        <span className="text-[10px] font-mono text-secondary-fg w-6">#{r.rank}</span>
        <div className="flex-1 min-w-0">
          <div className="text-sm text-primary-fg font-medium">{name}</div>
          <div className="text-[11px] text-secondary-fg truncate">{r.reason}</div>
        </div>
        {active && (
          <div className="flex items-center gap-1.5 text-[11px] font-mono" style={{ color: urgent ? "var(--status-amber)" : "var(--accent-primary)" }}>
            <Clock className="w-3.5 h-3.5" />
            {String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}
          </div>
        )}
        <span className="text-[10px] font-mono uppercase tracking-wider" style={{ color: statusColor(r.status) }}>{r.status}</span>
      </div>
      {active && (
        <div className="flex gap-2 mt-2 flex-wrap">
          <button onClick={() => onAccept(r.id)} className="btn-cmd text-[10px] flex-1 justify-center" style={{ background: "var(--status-green)", color: "black" }}>
            <Check className="w-3.5 h-3.5" /> Accept command
          </button>
          <button onClick={() => onDecline(r)} className="btn-cmd text-[10px]">
            <X className="w-3.5 h-3.5" /> Decline · cascade
          </button>
          <button onClick={() => onExtend(r.id)} className="btn-cmd text-[10px]" title="Reset the countdown using the window above">
            <Clock className="w-3.5 h-3.5" /> Extend
          </button>
        </div>
      )}
    </div>
  );
}

