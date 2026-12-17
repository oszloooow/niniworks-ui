import { formatTanggal, formatTanggalWaktu, toDateWib } from "../format";
import type { Period } from "../chart/chart-rules";

/**
 * Export laporan ke Excel (.xlsx). Aturan keamanan:
 * - Sel teks diawali = + - @ tab atau CR dinetralkan (diawali tanda petik) supaya tidak jadi rumus.
 * - Angka tetap angka (termasuk negatif) berformat rupiah; tanggal tetap tanggal.
 * - Hanya kolom yang dideklarasikan yang ditulis, jadi id internal dan rahasia tidak ikut.
 * - Jumlah baris dibatasi (MAX_EXPORT_ROWS); lebih dari itu ditolak dengan pesan jelas.
 * - Kredit Niniworks tidak pernah ditulis ke berkas.
 *
 * exceljs dimuat lewat import dinamis di dalam fungsi, jadi tidak masuk bundel utama.
 */

export const MAX_EXPORT_ROWS = 10_000;

export class ExportTooLargeError extends Error {
  constructor(count: number, max: number = MAX_EXPORT_ROWS) {
    super(
      `Data terlalu banyak untuk diexport (${count.toLocaleString("id-ID")} baris, maksimal ${max.toLocaleString("id-ID")}). Persempit filter atau periode, lalu coba lagi.`,
    );
    this.name = "ExportTooLargeError";
  }
}

export type ExportColumnKind = "text" | "money" | "number" | "date";

export interface ExportColumn {
  header: string;
  key: string;
  kind: ExportColumnKind;
}

export interface WorkbookInput {
  title: string;
  business: string;
  period: { from: string; to: string };
  columns: ExportColumn[];
  rows: Record<string, unknown>[];
  /** Ringkasan filter aktif; ditulis sebagai baris "Filter:" di kepala sheet. */
  activeFilters?: string[];
  /** Dipanggil dengan jumlah sel angka yang tidak sah (NaN/Infinity) yang dikosongkan. */
  onInvalid?: (count: number) => void;
  /** Waktu pembuatan; bawaan sekarang. */
  generatedAt?: Date;
}

/** Batas Excel 32.767 karakter per sel; dipotong lebih awal supaya aman. */
export const MAX_CELL_CHARS = 32_000;
const PLAIN_NUMBER = /^-?\d+(\.\d+)?$/;

/** Potong, lalu netralkan. Angka polos tidak diberi petik. */
function cleanText(text: string): string {
  const cut = text.length > MAX_CELL_CHARS ? `${text.slice(0, MAX_CELL_CHARS)}…` : text;
  return PLAIN_NUMBER.test(cut) ? cut : neutralizeCell(cut);
}

const DANGEROUS_START = /^[=+\-@\t\r]/;

/** Awali dengan tanda petik bila teks bisa dibaca Excel sebagai rumus. */
export function neutralizeCell(text: string): string {
  return DANGEROUS_START.test(text) ? `'${text}` : text;
}

/** Nama sheet Excel: maks 31 karakter, tanpa [ ] : * ? / \, tidak diawali/diakhiri petik. */
export function safeSheetName(name: string): string {
  const cleaned = name
    .replace(/[[\]:*?/\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^'+|'+$/g, "")
    .slice(0, 31)
    .trim();
  // "History" dicadangkan Excel.
  if (cleaned.toLowerCase() === "history") return "Laporan History";
  return cleaned || "Laporan";
}

/** "Laporan-Penjualan-Harian_2026-12-01_sd_2026-12-15.xlsx"; tanpa pemisah path. */
export function exportFileName(title: string, period: { from: string; to: string }): string {
  const slug = title
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  const date = (s: string) => (/^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : s.replace(/[^0-9-]/g, "")) || "tanggal";
  return `Laporan${slug ? `-${slug}` : ""}_${date(period.from)}_sd_${date(period.to)}.xlsx`;
}

/** Tanggal saja tetap; yang berjam diubah ke hari kalender WIB (UTC+7). Hasil: tengah malam UTC hari itu. */
function toDate(v: unknown): Date | null {
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const d = new Date(`${v}T00:00:00Z`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = v instanceof Date || typeof v === "string" || typeof v === "number" ? toDateWib(v) : null;
  if (!d || Number.isNaN(d.getTime())) return null;
  const w = new Date(d.getTime() + 7 * 3600_000);
  return new Date(Date.UTC(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate()));
}

function toNumber(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v.trim())) return Number(v);
  return null;
}

/** Rentang tanggal (YYYY-MM-DD, hari ini menurut WIB) untuk pilihan periode. */
export function periodRange(period: Period, now: Date = new Date()): { from: string; to: string } {
  const wib = new Date(now.getTime() + 7 * 3600_000);
  const y = wib.getUTCFullYear();
  const m = wib.getUTCMonth();
  const d = wib.getUTCDate();
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
  const from =
    period === "7h" ? Date.UTC(y, m, d - 6) : period === "30h" ? Date.UTC(y, m, d - 29) : period === "3b" ? Date.UTC(y, m - 3, d + 1) : Date.UTC(y, m - 12, d + 1);
  return { from: iso(from), to: iso(Date.UTC(y, m, d)) };
}

const RUPIAH_FMT = '"Rp" #,##0;-"Rp" #,##0';
const DATE_FMT = "dd/mm/yyyy";

function periodLabel(p: { from: string; to: string }): string {
  const f = (s: string) => (/^\d{4}-\d{2}-\d{2}/.test(s) ? formatTanggal(`${s.slice(0, 10)}T12:00:00+07:00`) : s);
  return `Periode: ${f(p.from)} s/d ${f(p.to)}`;
}

export async function buildWorkbook(input: WorkbookInput): Promise<ArrayBuffer> {
  const { title, business, period, columns, rows } = input;
  if (rows.length > MAX_EXPORT_ROWS) throw new ExportTooLargeError(rows.length);

  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  wb.creator = cleanText(business);
  wb.created = input.generatedAt ?? new Date();
  const ws = wb.addWorksheet(safeSheetName(title));

  const filters = (input.activeFilters ?? []).filter(Boolean);
  const meta = [
    business,
    title,
    periodLabel(period),
    ...(filters.length ? [`Filter: ${filters.join("; ")}`] : []),
    `Dibuat: ${formatTanggalWaktu(input.generatedAt ?? new Date())} WIB`,
  ];
  meta.forEach((line, i) => {
    const c = ws.getCell(i + 1, 1);
    c.value = cleanText(line);
    if (i < 2) c.font = { bold: true, size: i === 0 ? 14 : 12 };
  });

  const headerRow = ws.getRow(meta.length + 2);
  columns.forEach((col, i) => {
    const c = headerRow.getCell(i + 1);
    c.value = cleanText(col.header);
    c.font = { bold: true };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3EBDD" } };
    c.alignment = { horizontal: col.kind === "money" || col.kind === "number" ? "right" : "left" };
  });
  ws.views = [{ state: "frozen", ySplit: headerRow.number }];

  let invalid = 0;
  const widths = columns.map((c) => Math.max(10, Math.min(40, c.header.length + 2)));
  rows.forEach((row, ri) => {
    const r = ws.getRow(headerRow.number + 1 + ri);
    columns.forEach((col, ci) => {
      const raw = row[col.key];
      const cell = r.getCell(ci + 1);
      if (raw === null || raw === undefined || raw === "") return;
      if (typeof raw === "number" && !Number.isFinite(raw)) {
        invalid++;
        return;
      }
      if (col.kind === "text" && typeof raw === "number") {
        cell.value = raw;
        return;
      }
      if (col.kind === "money" || col.kind === "number") {
        const n = toNumber(raw);
        if (n !== null) {
          cell.value = n;
          cell.numFmt = col.kind === "money" ? RUPIAH_FMT : Number.isInteger(n) ? "#,##0" : "#,##0.00";
          widths[ci] = Math.max(widths[ci], Math.min(24, String(n).length + 6));
          return;
        }
      } else if (col.kind === "date") {
        const d = toDate(raw);
        if (d) {
          cell.value = d;
          cell.numFmt = DATE_FMT;
          widths[ci] = Math.max(widths[ci], 12);
          return;
        }
      }
      const text = cleanText(String(raw));
      cell.value = text;
      widths[ci] = Math.max(widths[ci], Math.min(40, text.length + 2));
    });
  });
  if (invalid > 0) input.onInvalid?.(invalid);
  ws.columns = widths.map((width) => ({ width }));

  const out = await wb.xlsx.writeBuffer();
  const u8 = out as unknown as Uint8Array;
  return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer;
}
