import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export interface LogbookPdfEntry {
  flight_date: string;
  departure_icao: string | null;
  arrival_icao: string | null;
  aircraft_tail?: string | null;
  total_time_min: number;
  pic_time_min: number;
  sic_time_min?: number;
  night_time_min: number;
  ifr_time_min: number;
  sim_time_min?: number;
  landings_day: number;
  landings_night: number;
  approval_status: string;
  remarks?: string | null;
  source?: string | null;
}

const h = (min: number) => (min / 60).toFixed(1);

async function digest(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32).toUpperCase();
}

/**
 * Civil-aviation-authority formatted pilot logbook extract.
 * Layout follows ICAO Annex 1 / KCAA personnel-licensing logbook columns.
 * Only entries verified (approved) by an authorised instructor are included.
 */
export async function exportVerifiedLogbookPdf(opts: {
  entries: LogbookPdfEntry[];
  studentName: string;
  licenceRef?: string;
  organisation: string;
  authority?: string;
}): Promise<void> {
  const verified = opts.entries.filter((e) => e.approval_status === "approved");
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const authority = opts.authority ?? "Kenya Civil Aviation Authority";

  const totals = verified.reduce(
    (a, e) => ({
      total: a.total + e.total_time_min,
      pic: a.pic + e.pic_time_min,
      sic: a.sic + (e.sic_time_min ?? 0),
      night: a.night + e.night_time_min,
      ifr: a.ifr + e.ifr_time_min,
      sim: a.sim + (e.sim_time_min ?? 0),
      ld: a.ld + e.landings_day,
      ln: a.ln + e.landings_night,
    }),
    { total: 0, pic: 0, sic: 0, night: 0, ifr: 0, sim: 0, ld: 0, ln: 0 },
  );

  const ref = await digest(
    JSON.stringify({ n: opts.studentName, o: opts.organisation, t: totals, c: verified.length }),
  );

  const cols = [
    { label: "DATE", x: 32, w: 58 },
    { label: "FROM", x: 90, w: 40 },
    { label: "TO", x: 130, w: 40 },
    { label: "AIRCRAFT", x: 170, w: 62 },
    { label: "TOTAL", x: 232, w: 40 },
    { label: "PIC", x: 272, w: 36 },
    { label: "SIC", x: 308, w: 36 },
    { label: "NIGHT", x: 344, w: 40 },
    { label: "IFR", x: 384, w: 36 },
    { label: "SIM", x: 420, w: 36 },
    { label: "LDG D/N", x: 456, w: 50 },
    { label: "VERIFIED", x: 506, w: 60 },
  ];

  let page = pdf.addPage([595, 842]);
  let y = 0;

  const header = (first: boolean) => {
    const { height, width } = page.getSize();
    y = height - 46;
    page.drawText("PILOT FLIGHT TIME RECORD — CERTIFIED EXTRACT", { x: 32, y, size: 13, font: bold, color: rgb(0.05, 0.1, 0.2) });
    y -= 15;
    page.drawText(`For submission to ${authority} · ICAO Annex 1 logbook format`, { x: 32, y, size: 8, font, color: rgb(0.35, 0.38, 0.45) });
    y -= 18;
    if (first) {
      page.drawText(`Licence holder: ${opts.studentName}`, { x: 32, y, size: 10, font: bold, color: rgb(0.1, 0.1, 0.15) });
      page.drawText(`Licence/Student ref: ${opts.licenceRef ?? "—"}`, { x: 330, y, size: 9, font, color: rgb(0.2, 0.2, 0.3) });
      y -= 13;
      page.drawText(`Approved training organisation: ${opts.organisation}`, { x: 32, y, size: 9, font, color: rgb(0.2, 0.2, 0.3) });
      page.drawText(`Issued: ${new Date().toISOString().slice(0, 10)}`, { x: 330, y, size: 9, font, color: rgb(0.2, 0.2, 0.3) });
      y -= 20;
    }
    page.drawRectangle({ x: 32, y: y - 4, width: width - 64, height: 16, color: rgb(0.92, 0.94, 0.97) });
    cols.forEach((c) => page.drawText(c.label, { x: c.x + 1, y, size: 6.5, font: bold, color: rgb(0.2, 0.2, 0.3) }));
    y -= 16;
  };

  header(true);

  for (const e of verified) {
    if (y < 120) {
      page = pdf.addPage([595, 842]);
      header(false);
    }
    const row = [
      e.flight_date,
      e.departure_icao ?? "—",
      e.arrival_icao ?? "—",
      e.aircraft_tail ?? "—",
      h(e.total_time_min),
      h(e.pic_time_min),
      h(e.sic_time_min ?? 0),
      h(e.night_time_min),
      h(e.ifr_time_min),
      h(e.sim_time_min ?? 0),
      `${e.landings_day}/${e.landings_night}`,
      e.source === "telemetry" ? "GPS/ACARS" : "Instructor",
    ];
    row.forEach((v, i) => page.drawText(String(v), { x: cols[i].x + 1, y, size: 7, font, color: rgb(0.1, 0.1, 0.15) }));
    y -= 13;
  }

  // Totals block
  y -= 8;
  page.drawRectangle({ x: 32, y: y - 4, width: 531, height: 16, color: rgb(0.95, 0.96, 0.99) });
  const totalRow = ["TOTALS", "", "", `${verified.length} flights`, h(totals.total), h(totals.pic), h(totals.sic), h(totals.night), h(totals.ifr), h(totals.sim), `${totals.ld}/${totals.ln}`, ""];
  totalRow.forEach((v, i) => page.drawText(String(v), { x: cols[i].x + 1, y, size: 7, font: bold, color: rgb(0.05, 0.1, 0.2) }));
  y -= 34;

  page.drawText(
    "I certify that the flight times recorded above are a true extract of verified entries held in the SkyTrack digital logbook,",
    { x: 32, y, size: 8, font, color: rgb(0.2, 0.2, 0.3) },
  );
  y -= 11;
  page.drawText(
    "each countersigned by an authorised instructor and, where marked GPS/ACARS, corroborated by aircraft telemetry.",
    { x: 32, y, size: 8, font, color: rgb(0.2, 0.2, 0.3) },
  );
  y -= 34;

  page.drawLine({ start: { x: 32, y }, end: { x: 240, y }, thickness: 0.7, color: rgb(0.4, 0.4, 0.5) });
  page.drawLine({ start: { x: 320, y }, end: { x: 528, y }, thickness: 0.7, color: rgb(0.4, 0.4, 0.5) });
  y -= 11;
  page.drawText("Head of Training / Chief Flight Instructor", { x: 32, y, size: 7.5, font, color: rgb(0.35, 0.38, 0.45) });
  page.drawText("Date & official stamp", { x: 320, y, size: 7.5, font, color: rgb(0.35, 0.38, 0.45) });

  page.drawText(`Document verification reference: ${ref}`, { x: 32, y: 46, size: 7, font: bold, color: rgb(0.2, 0.2, 0.3) });
  page.drawText(
    "Generated by SkyTrack · personal data processed under the Kenya Data Protection Act 2019 and GDPR.",
    { x: 32, y: 34, size: 6.5, font, color: rgb(0.45, 0.47, 0.55) },
  );

  const bytes = await pdf.save();
  const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `logbook-${opts.studentName.replace(/\s+/g, "-").toLowerCase()}-${new Date().toISOString().slice(0, 10)}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
