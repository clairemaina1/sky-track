// Flight duty period checks. Defaults are conservative EASA-FTL-inspired values
// and are NOT an operator's approved Ops Manual. When an org has uploaded its
// approved thresholds (table org_ftl_limits), pass them in as `limits` — those
// always win, and the result reports which source was used.

export type FtlLimits = {
  fdp_by_sectors: Record<string, number>;
  min_rest_hours: number;
  max_hours_7d: number;
  max_hours_28d: number;
  ops_manual_ref?: string | null;
};

export const DEFAULT_FTL_LIMITS: FtlLimits = {
  fdp_by_sectors: { 1: 13, 2: 12.5, 3: 12, 4: 11.5, 5: 11, 6: 10.5, 7: 10, 8: 9 },
  min_rest_hours: 10,
  max_hours_7d: 60,
  max_hours_28d: 190,
  ops_manual_ref: null,
};

export type DutyCheck = {
  ok: boolean;
  reason?: string;
  maxFDPHours: number;
  requestedFDPHours: number;
  restRequiredHours: number;
  restAvailableHours: number;
  limitsSource: "operator_ops_manual" | "skytrack_default";
};

export function fdpLimit(sectors: number, limits: FtlLimits = DEFAULT_FTL_LIMITS) {
  const s = Math.max(1, Math.min(8, sectors | 0));
  return Number(limits.fdp_by_sectors[String(s)] ?? DEFAULT_FTL_LIMITS.fdp_by_sectors[String(s)]);
}

export function checkDutyAssignment(opts: {
  sectors: number;
  requestedFDPHours: number;
  restAvailableHours: number;
  totalHoursLast7Days: number;
  totalHoursLast28Days: number;
  limits?: FtlLimits | null;
}): DutyCheck {
  const L = opts.limits ?? DEFAULT_FTL_LIMITS;
  const maxFDP = fdpLimit(opts.sectors, L);
  const restRequired = Math.max(L.min_rest_hours, opts.requestedFDPHours);
  const failures: string[] = [];
  if (opts.requestedFDPHours > maxFDP) failures.push(`FDP ${opts.requestedFDPHours.toFixed(1)}h > max ${maxFDP}h for ${opts.sectors} sectors`);
  if (opts.restAvailableHours < restRequired) failures.push(`Rest ${opts.restAvailableHours.toFixed(1)}h < required ${restRequired}h`);
  if (opts.totalHoursLast7Days + opts.requestedFDPHours > L.max_hours_7d) failures.push(`Would exceed ${L.max_hours_7d}h in 7 days`);
  if (opts.totalHoursLast28Days + opts.requestedFDPHours > L.max_hours_28d) failures.push(`Would exceed ${L.max_hours_28d}h in 28 days`);
  return {
    ok: failures.length === 0,
    reason: failures.join(" · ") || undefined,
    maxFDPHours: maxFDP,
    requestedFDPHours: opts.requestedFDPHours,
    restRequiredHours: restRequired,
    restAvailableHours: opts.restAvailableHours,
    limitsSource: opts.limits ? "operator_ops_manual" : "skytrack_default",
  };
}
