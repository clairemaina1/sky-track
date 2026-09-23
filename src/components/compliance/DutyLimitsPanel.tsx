import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_FTL_LIMITS, type FtlLimits } from "@/lib/duty";

type Row = FtlLimits & { approved_by_authority?: string | null; updated_at?: string };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export function useFtlLimits(orgId: string | null | undefined) {
  return useQuery({
    queryKey: ["ftl-limits", orgId],
    enabled: !!orgId,
    queryFn: async (): Promise<Row | null> => {
      const { data, error } = await db.from("org_ftl_limits").select("*").eq("org_id", orgId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

const SECTORS = ["1", "2", "3", "4", "5", "6", "7", "8"];

export function DutyLimitsPanel({ orgId, canEdit }: { orgId: string; canEdit: boolean }) {
  const qc = useQueryClient();
  const { data, isLoading } = useFtlLimits(orgId);
  const [fdp, setFdp] = useState<Record<string, number>>(DEFAULT_FTL_LIMITS.fdp_by_sectors);
  const [rest, setRest] = useState(DEFAULT_FTL_LIMITS.min_rest_hours);
  const [h7, setH7] = useState(DEFAULT_FTL_LIMITS.max_hours_7d);
  const [h28, setH28] = useState(DEFAULT_FTL_LIMITS.max_hours_28d);
  const [ref, setRef] = useState("");
  const [authority, setAuthority] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data) return;
    setFdp({ ...DEFAULT_FTL_LIMITS.fdp_by_sectors, ...data.fdp_by_sectors });
    setRest(Number(data.min_rest_hours));
    setH7(Number(data.max_hours_7d));
    setH28(Number(data.max_hours_28d));
    setRef(data.ops_manual_ref ?? "");
    setAuthority(data.approved_by_authority ?? "");
  }, [data]);

  function validate(): string | null {
    for (const s of SECTORS) {
      const v = fdp[s];
      if (!(v > 0 && v <= 18)) return `Max duty for ${s} sector(s) must be between 0 and 18 hours.`;
      if (s !== "1" && v > fdp[String(Number(s) - 1)]) return `Max duty should not increase with more sectors (check ${s}).`;
    }
    if (!(rest >= 8 && rest <= 48)) return "Minimum rest must be 8–48 hours.";
    if (!(h7 > 0 && h7 <= 100)) return "7-day cap must be 1–100 hours.";
    if (!(h28 > h7 && h28 <= 300)) return "28-day cap must exceed the 7-day cap and be at most 300 hours.";
    if (ref.trim().length < 3) return "Enter the Ops Manual reference (e.g. OM-A Ch.7 Rev 12).";
    return null;
  }

  async function save() {
    const err = validate();
    if (err) return setMsg(err);
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    const { error } = await db.from("org_ftl_limits").upsert({
      org_id: orgId,
      fdp_by_sectors: fdp,
      min_rest_hours: rest,
      max_hours_7d: h7,
      max_hours_28d: h28,
      ops_manual_ref: ref.trim(),
      approved_by_authority: authority.trim() || null,
      updated_by: u.user?.id ?? null,
    });
    setBusy(false);
    if (error) return setMsg(`Could not save: ${error.message}`);
    await qc.invalidateQueries({ queryKey: ["ftl-limits", orgId] });
    setMsg("Approved limits saved. Duty checks now use your Ops Manual.");
  }

  async function importFile(file: File) {
    try {
      const text = await file.text();
      if (file.name.endsWith(".json")) {
        const j = JSON.parse(text);
        if (j.fdp_by_sectors) setFdp({ ...fdp, ...j.fdp_by_sectors });
        if (j.min_rest_hours) setRest(Number(j.min_rest_hours));
        if (j.max_hours_7d) setH7(Number(j.max_hours_7d));
        if (j.max_hours_28d) setH28(Number(j.max_hours_28d));
        if (j.ops_manual_ref) setRef(String(j.ops_manual_ref));
        if (j.approved_by_authority) setAuthority(String(j.approved_by_authority));
      } else {
        // CSV: key,value rows. Keys: sectors_1..sectors_8, min_rest_hours, max_hours_7d, max_hours_28d, ops_manual_ref, approved_by_authority
        const next = { ...fdp };
        for (const line of text.split(/\r?\n/)) {
          const [k, v] = line.split(",").map((x) => x?.trim());
          if (!k || v === undefined) continue;
          const m = k.match(/^sectors_(\d)$/);
          if (m) next[m[1]] = Number(v);
          else if (k === "min_rest_hours") setRest(Number(v));
          else if (k === "max_hours_7d") setH7(Number(v));
          else if (k === "max_hours_28d") setH28(Number(v));
          else if (k === "ops_manual_ref") setRef(v);
          else if (k === "approved_by_authority") setAuthority(v);
        }
        setFdp(next);
      }
      setMsg("File loaded — review the values, then save.");
    } catch {
      setMsg("That file couldn't be read. Use the JSON or CSV template.");
    }
  }

  function downloadTemplate() {
    const rows = [
      "key,value",
      ...SECTORS.map((s) => `sectors_${s},${DEFAULT_FTL_LIMITS.fdp_by_sectors[s]}`),
      `min_rest_hours,${DEFAULT_FTL_LIMITS.min_rest_hours}`,
      `max_hours_7d,${DEFAULT_FTL_LIMITS.max_hours_7d}`,
      `max_hours_28d,${DEFAULT_FTL_LIMITS.max_hours_28d}`,
      "ops_manual_ref,OM-A Ch.7 Rev 1",
      "approved_by_authority,KCAA",
    ];
    const url = URL.createObjectURL(new Blob([rows.join("\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "skytrack-duty-limits-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const usingOperator = !!data;
  const numInput = (v: number, set: (n: number) => void) => (
    <input
      type="number"
      step="0.5"
      value={Number.isFinite(v) ? v : ""}
      disabled={!canEdit}
      onChange={(e) => set(Number(e.target.value))}
      className="mt-1 w-full px-2 py-1.5 text-sm font-mono"
      style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" }}
    />
  );
  const lbl = "text-[10px] font-display uppercase tracking-wider text-secondary-fg";

  if (isLoading) return <div className="text-sm text-secondary-fg">Loading duty limits…</div>;

  return (
    <div className="space-y-4">
      <div
        className="p-3 text-sm border"
        style={{
          borderColor: usingOperator ? "var(--accent-primary)" : "var(--border-subtle)",
        }}
      >
        {usingOperator ? (
          <>
            <strong>Using your approved Ops Manual</strong> — {data?.ops_manual_ref}
            {data?.approved_by_authority ? ` · approved by ${data.approved_by_authority}` : ""}
            {data?.updated_at ? ` · updated ${new Date(data.updated_at).toLocaleDateString()}` : ""}
          </>
        ) : (
          <>
            <strong>Using SkyTrack defaults.</strong> These are conservative guide values, not your approved limits.
            Enter or upload your Ops Manual thresholds before using crew allocation for dispatch.
          </>
        )}
      </div>

      <div>
        <div className={lbl}>Maximum duty period by number of sectors (hours)</div>
        <div className="grid grid-cols-4 md:grid-cols-8 gap-2 mt-1">
          {SECTORS.map((s) => (
            <div key={s}>
              <div className="font-mono text-[10px] text-secondary-fg">{s} sector{s === "1" ? "" : "s"}</div>
              {numInput(fdp[s], (n) => setFdp({ ...fdp, [s]: n }))}
            </div>
          ))}
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-3">
        <div><div className={lbl}>Minimum rest (h)</div>{numInput(rest, setRest)}</div>
        <div><div className={lbl}>Max flight hours · 7 days</div>{numInput(h7, setH7)}</div>
        <div><div className={lbl}>Max flight hours · 28 days</div>{numInput(h28, setH28)}</div>
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        <div>
          <div className={lbl}>Ops Manual reference</div>
          <input value={ref} disabled={!canEdit} onChange={(e) => setRef(e.target.value)} placeholder="OM-A Ch.7 Rev 12"
            className="mt-1 w-full px-2 py-1.5 text-sm"
            style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" }} />
        </div>
        <div>
          <div className={lbl}>Approved by (authority)</div>
          <input value={authority} disabled={!canEdit} onChange={(e) => setAuthority(e.target.value)} placeholder="KCAA"
            className="mt-1 w-full px-2 py-1.5 text-sm"
            style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" }} />
        </div>
      </div>

      {canEdit ? (
        <div className="flex flex-wrap items-center gap-2">
          <label className="px-3 py-2 border text-[11px] font-display uppercase tracking-[0.14em] cursor-pointer" style={{ borderColor: "var(--border-subtle)" }}>
            Upload file (CSV / JSON)
            <input type="file" accept=".csv,.json" className="hidden" onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />
          </label>
          <button onClick={downloadTemplate} className="px-3 py-2 border text-[11px] font-display uppercase tracking-[0.14em]" style={{ borderColor: "var(--border-subtle)" }}>
            Download template
          </button>
          <button onClick={save} disabled={busy} className="px-4 py-2 font-display uppercase text-[11px] tracking-[0.14em] disabled:opacity-50"
            style={{ background: "var(--accent-primary)", color: "var(--bg-void)" }}>
            {busy ? "Saving…" : "Save approved limits"}
          </button>
        </div>
      ) : (
        <div className="text-xs text-secondary-fg">Only organisation admins can change duty limits.</div>
      )}
      {msg && <div className="text-xs">{msg}</div>}
    </div>
  );
}
