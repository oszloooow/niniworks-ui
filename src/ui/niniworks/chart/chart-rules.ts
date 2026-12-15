/**
 * Aturan grafik Niniworks (spec §17), murni dan tanpa React supaya bisa diuji.
 * Data menentukan jenis grafik yang boleh; pengguna memilih di antaranya.
 */
export type ChartKind = "line" | "bar" | "hbar" | "donut" | "pie";
export type DataShape = "trend" | "compare" | "share";

export const KIND_LABEL: Record<ChartKind, string> = {
  line: "Garis",
  bar: "Batang",
  hbar: "Batang mendatar",
  donut: "Donat",
  pie: "Pie",
};

export const CHART_KINDS = Object.keys(KIND_LABEL) as ChartKind[];

/** Jenis yang boleh untuk bentuk data. Pie dan donat tidak dipakai bila ada nilai negatif. */
export function allowedKinds(shape: DataShape, values: number[]): ChartKind[] {
  if (shape === "trend") return ["line", "bar"];
  if (shape === "compare") return ["bar", "hbar"];
  return values.some((v) => v < 0) ? ["hbar"] : ["donut", "pie", "hbar"];
}

/** Pilihan tersimpan yang tidak lagi diizinkan diganti pilihan pertama. */
export function resolveKind(stored: string | null | undefined, allowed: ChartKind[]): ChartKind {
  return allowed.find((k) => k === stored) ?? allowed[0];
}

export interface SliceRow {
  label: string;
  value: number;
}
export interface Slice extends SliceRow {
  /** Indeks warna seri. Tanpa lipat = posisi data; setelah dilipat = urutan nilai 0..N-2, supaya hanya Lainnya yang abu-abu. -1 = Lainnya. */
  colorIndex: number;
}

export const OTHER_LABEL = "Lainnya";
/** Pie dan donat: paling banyak 5 irisan termasuk Lainnya. */
export const MAX_SLICES = 5;
/** Warna kategori: paling banyak 8, tidak pernah diputar ulang. */
export const MAX_SERIES = 8;

/** Urut dari terbesar; yang melebihi `max` digabung ke "Lainnya" (total tetap sama). */
export function foldSlices(rows: SliceRow[], max: number = MAX_SLICES): Slice[] {
  const indexed = rows.map((r, i) => ({ ...r, colorIndex: i }));
  if (indexed.length <= max) return indexed;
  const sorted = [...indexed].sort((a, b) => b.value - a.value);
  const kept = sorted.slice(0, max - 1).map((r, i) => ({ ...r, colorIndex: i }));
  const rest = sorted.slice(max - 1);
  return [...kept, { label: OTHER_LABEL, value: rest.reduce((s, r) => s + r.value, 0), colorIndex: -1 }];
}

export interface ChartSeries {
  key: string;
  name: string;
}
export type ChartRow = { label: string } & Record<string, string | number>;

/** Lebih dari 8 seri: seri ke-8 dan seterusnya digabung menjadi satu "Lainnya". */
export function foldSeries(series: ChartSeries[], rows: ChartRow[]): { series: ChartSeries[]; rows: ChartRow[] } {
  if (series.length <= MAX_SERIES) return { series, rows };
  const kept = series.slice(0, MAX_SERIES - 1);
  const rest = series.slice(MAX_SERIES - 1);
  const otherKey = "__lainnya";
  return {
    series: [...kept, { key: otherKey, name: OTHER_LABEL }],
    rows: rows.map((r) => ({ ...r, [otherKey]: rest.reduce((s, x) => s + Number(r[x.key] ?? 0), 0) })),
  };
}

/** Warna lewat variabel CSS supaya kedua gaya jalan. Indeks di luar 0-7 = abu-abu "Lainnya". */
export function seriesColor(index: number): string {
  return index >= 0 && index < MAX_SERIES ? `var(--nw-series-${index + 1})` : "var(--nw-series-other)";
}

const id1 = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
/** Angka sumbu yang pendek: 1500 -> "1,5 rb", 2500000 -> "2,5 jt", 3e9 -> "3 M", 1,25e12 -> "1,25 T". */
export function compactNumber(n: number): string {
  if (!Number.isFinite(n)) return "";
  const abs = Math.abs(n);
  const [div, unit] = abs >= 1e12 ? [1e12, " T"] : abs >= 1e9 ? [1e9, " M"] : abs >= 1e6 ? [1e6, " jt"] : abs >= 1e3 ? [1e3, " rb"] : [1, ""];
  const out = id1.format(n / div) + unit;
  return out === "-0" ? "0" : out;
}

/** Potong label panjang untuk sumbu; teks lengkap tetap ada di tooltip dan tabel. */
export function shortLabel(label: string, max = 12): string {
  return label.length > max ? `${label.slice(0, max - 1)}…` : label;
}

export type Period = "7h" | "30h" | "3b" | "12b";
export const PERIODS: { value: Period; label: string }[] = [
  { value: "7h", label: "7 hari terakhir" },
  { value: "30h", label: "30 hari terakhir" },
  { value: "3b", label: "3 bulan terakhir" },
  { value: "12b", label: "12 bulan terakhir" },
];
export const DEFAULT_PERIOD: Period = "30h";
const isPeriod = (v: unknown): v is Period => PERIODS.some((p) => p.value === v);
const isKind = (v: unknown): v is ChartKind => CHART_KINDS.some((k) => k === v);

export const chartStorageKey = (userId: string, id: string) => `nini:chart:${userId}:${id}`;

export interface ChartChoice {
  kind: ChartKind | null;
  period: Period | null;
}

/** Alamat menang atas penyimpanan; nilai yang tidak dikenal dibuang. */
export function readChartChoice(id: string, q: URLSearchParams, stored: ChartChoice | null): ChartChoice {
  const kind = q.get(`c.${id}`);
  const period = q.get(`p.${id}`);
  return {
    kind: isKind(kind) ? kind : isKind(stored?.kind) ? stored.kind : null,
    period: isPeriod(period) ? period : isPeriod(stored?.period) ? stored.period : null,
  };
}

/** Query string baru dengan pilihan kartu ini; parameter lain tidak diubah. */
export function writeChartChoice(query: string, id: string, choice: { kind: ChartKind; period: Period }): string {
  const q = new URLSearchParams(query);
  q.delete(`c.${id}`);
  q.delete(`p.${id}`);
  q.set(`c.${id}`, choice.kind);
  q.set(`p.${id}`, choice.period);
  return q.toString();
}

/** Isi simpanan dari teks mentah; rusak = tidak ada. */
export function parseStoredChoice(raw: string | null): ChartChoice | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<ChartChoice>;
    return { kind: isKind(v.kind) ? v.kind : null, period: isPeriod(v.period) ? v.period : null };
  } catch {
    return null;
  }
}

/** Periode yang perlu diberitahukan ke induk setelah pilihan dipulihkan; null bila tidak berubah dari bawaan. */
export function periodToNotify(restored: Period | null, defaultPeriod: Period): Period | null {
  return restored && restored !== defaultPeriod ? restored : null;
}
