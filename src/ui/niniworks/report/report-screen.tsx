"use client";

import "./print.css";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Download, Printer } from "lucide-react";
import { Button } from "../button";
import { StatCard } from "../card";
import { PeriodPicker } from "../chart/chart-card";
import { PERIODS, type Period } from "../chart/chart-rules";
import { DataTable, type ColumnDef } from "../data-table";
import { formatAngka, formatRupiah, formatTanggal, formatTanggalWaktu } from "../format";
import { Skeleton } from "../states";
import { useToast } from "../toast";
import { exportFileName, type ExportColumn, type ExportColumnKind } from "./excel";

export interface ReportColumn extends ExportColumn {
  header: string;
  key: string;
  kind: ExportColumnKind;
}

export interface ReportStat {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
}

export interface ReportScreenProps<T extends Record<string, unknown>> {
  title: string;
  /** Nama usaha: tampil di cetak dan di berkas Excel. */
  business: string;
  period: Period;
  onPeriodChange: (p: Period) => void;
  /** Rentang tanggal (YYYY-MM-DD) dari periode terpilih; lihat `periodRange`. */
  range: { from: string; to: string };
  /** Filter milik halaman (tampil di layar saja). */
  filters?: ReactNode;
  /** Ringkasan filter aktif, ikut tercetak dan dituliskan, mis. ["Kategori: Minuman"]. */
  activeFilters?: string[];
  stats?: ReportStat[];
  /** Grafik laporan (mis. ChartCard). */
  charts?: ReactNode;
  columns: ReportColumn[];
  /** SEMUA baris sesuai filter aktif, bukan hanya satu halaman: export dan cetak memakai ini. */
  rows: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

const numeric = (k: ExportColumnKind) => k === "money" || k === "number";

function formatCell(kind: ExportColumnKind, v: unknown): string {
  if (v === null || v === undefined || v === "") return "";
  if (kind === "money") return typeof v === "number" ? formatRupiah(v) : String(v);
  if (kind === "number") return typeof v === "number" ? formatAngka(v) : String(v);
  if (kind === "date") return formatTanggal(v as string | Date);
  return String(v);
}

const rangeText = (r: { from: string; to: string }) => {
  const f = (s: string) => formatTanggal(`${s}T12:00:00+07:00`);
  return `${f(r.from)} s/d ${f(r.to)}`;
};

/**
 * Laporan: periode, filter, angka ringkasan, grafik, tabel rinci, export Excel, cetak.
 * Export dan cetak memuat semua baris sesuai filter aktif dan menyebut periode serta nama usaha.
 * Cetak A4 tanpa sidebar, tombol, dan kredit Niniworks. exceljs dimuat hanya saat tombol Export diketuk.
 */
export function ReportScreen<T extends Record<string, unknown>>({
  title,
  business,
  period,
  onPeriodChange,
  range,
  filters,
  activeFilters = [],
  stats = [],
  charts,
  columns,
  rows,
  rowKey,
  loading = false,
  error = null,
  onRetry,
}: ReportScreenProps<T>) {
  const { toast } = useToast();
  const [exporting, setExporting] = useState(false);
  // Waktu dibuat ditulis langsung ke teks (bukan lewat state) di browser, dan diperbarui tepat
  // sebelum cetak, supaya ikut masuk ke tangkapan cetak.
  const stampRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const stamp = () => {
      if (stampRef.current) stampRef.current.textContent = `${formatTanggalWaktu(new Date())} WIB`;
    };
    stamp();
    window.addEventListener("beforeprint", stamp);
    return () => window.removeEventListener("beforeprint", stamp);
  }, []);

  const tableColumns = useMemo<ColumnDef<T>[]>(
    () =>
      columns.map((c, i) => ({
        key: c.key,
        header: c.header,
        priority: i < 2 ? 1 : 2,
        align: numeric(c.kind) ? "right" : "left",
        accessor: (r) => {
          const v = r[c.key];
          return typeof v === "number" || typeof v === "string" ? v : v instanceof Date ? v.toISOString() : null;
        },
        cell: (r) => formatCell(c.kind, r[c.key]),
      })),
    [columns],
  );

  const doExport = useCallback(async () => {
    setExporting(true);
    try {
      const { buildWorkbook, ExportTooLargeError } = await import("./excel");
      try {
        let invalid = 0;
        const buf = await buildWorkbook({
          title,
          business,
          period: range,
          columns,
          rows,
          activeFilters,
          generatedAt: new Date(),
          onInvalid: (n) => (invalid = n),
        });
        const url = URL.createObjectURL(
          new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
        );
        const a = document.createElement("a");
        a.href = url;
        a.download = exportFileName(title, range);
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
        toast(
          invalid > 0
            ? {
                title: "Export selesai, ada sel dikosongkan",
                description: `${invalid.toLocaleString("id-ID")} sel berisi angka tidak sah dan dikosongkan. Periksa datanya.`,
                tone: "warning",
              }
            : { title: "Export selesai", description: `${rows.length.toLocaleString("id-ID")} baris diexport.`, tone: "success" },
        );
      } catch (e) {
        if (e instanceof ExportTooLargeError) toast({ title: "Data terlalu banyak", description: e.message, tone: "warning" });
        else throw e;
      }
    } catch {
      toast({ title: "Gagal export", description: "Berkas Excel belum jadi. Coba lagi sebentar lagi.", tone: "danger" });
    } finally {
      setExporting(false);
    }
  }, [title, business, range, columns, rows, activeFilters, toast]);

  const blocked = loading || error !== null;
  const periodLabel = PERIODS.find((p) => p.value === period)?.label ?? "";

  return (
    <div className="min-w-0 space-y-6">
      {/* Kepala cetak: hanya tampak di kertas. */}
      <div className="nw-print-only nw-print-header" data-testid="print-header">
        <p className="text-sm font-bold">{business}</p>
        <h1 className="text-xl font-bold">{title}</h1>
        <p className="text-sm">Periode: {rangeText(range)}</p>
        {activeFilters.length > 0 && <p className="text-sm">Filter: {activeFilters.join("; ")}</p>}
        <p className="text-xs">
          Dibuat: <span ref={stampRef} suppressHydrationWarning />
        </p>
      </div>

      <header className="nw-screen-only flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{title}</h1>
          <p className="mt-1 text-sm text-ink-muted sm:text-base">
            {business} · {rangeText(range)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={doExport} loading={exporting} disabled={blocked} leftIcon={<Download className="h-4 w-4" />}>
            Export Excel
          </Button>
          <Button variant="secondary" onClick={() => window.print()} disabled={blocked} leftIcon={<Printer className="h-4 w-4" />}>
            Cetak
          </Button>
        </div>
      </header>

      <div className="nw-screen-only flex flex-wrap items-center gap-3">
        <PeriodPicker value={period} onChange={onPeriodChange} label="Periode laporan" />
        {filters}
        <span className="sr-only">Periode terpilih: {periodLabel}</span>
      </div>

      {stats.length > 0 && (
        <div className="nw-print-keep grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 print:grid-cols-4">
          {loading
            ? stats.map((s) => <Skeleton key={s.label} className="h-24" />)
            : stats.map((s) => <StatCard key={s.label} {...s} />)}
        </div>
      )}

      {charts && <div className="nw-print-keep min-w-0">{charts}</div>}

      <div className="nw-screen-only min-w-0">
        <DataTable
          rows={rows}
          columns={tableColumns}
          rowKey={rowKey}
          urlState
          loading={loading}
          error={error}
          onRetry={onRetry}
          caption={`Rincian ${title}`}
          emptyTitle="Belum ada data pada periode ini"
          emptyDescription="Pilih periode lain atau ubah filter."
        />
      </div>

      {/* Tabel cetak: semua baris, bukan satu halaman. */}
      <table className="nw-print-only nw-print-table" data-testid="print-table">
        <caption className="sr-only">Rincian {title}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={numeric(c.kind) ? "nw-num" : undefined}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)}>
              {columns.map((c) => (
                <td key={c.key} className={numeric(c.kind) ? "nw-num" : undefined}>
                  {formatCell(c.kind, r[c.key])}
                </td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length}>Tidak ada data pada periode ini.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
