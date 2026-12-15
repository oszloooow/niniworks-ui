"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Table2 } from "lucide-react";
import { Card, CardHeader } from "../card";
import { cn } from "../cn";
import { control } from "../form";
import { formatAngka, formatRupiah } from "../format";
import { EmptyState, ErrorState, Skeleton } from "../states";
import {
  DEFAULT_PERIOD,
  KIND_LABEL,
  MAX_SERIES,
  PERIODS,
  allowedKinds,
  chartStorageKey,
  compactNumber,
  foldSeries,
  foldSlices,
  parseStoredChoice,
  periodToNotify,
  readChartChoice,
  resolveKind,
  seriesColor,
  shortLabel,
  writeChartChoice,
  type ChartKind,
  type ChartRow,
  type ChartSeries,
  type DataShape,
  type Period,
} from "./chart-rules";

export type ChartUnit = "rupiah" | "angka";

const fmt = (unit: ChartUnit, n: number) => (unit === "rupiah" ? formatRupiah(n) : formatAngka(n));
const fmtShort = (unit: ChartUnit, n: number) => (unit === "rupiah" ? `Rp ${compactNumber(n)}` : compactNumber(n));

const AXIS = { fill: "var(--color-ink-muted)", fontSize: 12 } as const;

export function PeriodPicker({
  value,
  onChange,
  label = "Periode",
}: {
  value: Period;
  onChange: (p: Period) => void;
  label?: string;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value as Period)}
      className={cn(control, "w-auto! max-w-full pr-8")}
    >
      {PERIODS.map((p) => (
        <option key={p.value} value={p.value}>
          {p.label}
        </option>
      ))}
    </select>
  );
}

interface TipProps {
  active?: boolean;
  payload?: { name?: string; value?: number; color?: string; payload?: { label?: string; fill?: string } }[];
  label?: string;
  unit: ChartUnit;
}

function ChartTooltip({ active, payload, label, unit }: TipProps) {
  if (!active || !payload?.length) return null;
  const title = label ?? payload[0].payload?.label ?? payload[0].name;
  return (
    <div className="max-w-64 rounded-control border-[1.5px] border-line-strong bg-surface p-3 text-sm shadow-pop">
      <p className="break-words font-bold text-ink">{title}</p>
      <ul className="mt-1 space-y-0.5">
        {payload.map((p, i) => (
          <li key={i} className="flex items-center gap-2 text-ink">
            <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: p.color ?? p.payload?.fill }} />
            <span className="min-w-0 break-words text-ink-muted">{payload.length > 1 || p.name !== "value" ? p.name : ""}</span>
            <span className="ml-auto pl-2 font-semibold tabular-nums">{fmt(unit, Number(p.value ?? 0))}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface ChartCardProps {
  id: string;
  title: string;
  shape: DataShape;
  /** Satu seri: { label, value }. Beberapa seri: isi `series` dan beri tiap baris satu angka per kunci. */
  rows: ChartRow[];
  series?: ChartSeries[];
  unit?: ChartUnit;
  state?: "ready" | "loading" | "error";
  errorMessage?: string;
  onRetry?: () => void;
  /** Dipakai untuk kunci simpanan per pengguna. */
  userId?: string;
  defaultPeriod?: Period;
  /** Dipanggil saat periode berubah (termasuk saat pilihan tersimpan dipulihkan). */
  onPeriodChange?: (period: Period) => void;
  description?: string;
  emptyHint?: string;
}

/** Kartu grafik: pengguna hanya mengganti jenis grafik dan periode; pilihannya diingat per pengguna. */
export function ChartCard({
  id,
  title,
  shape,
  rows,
  series,
  unit = "rupiah",
  state = "ready",
  errorMessage = "Periksa koneksi internet, lalu coba lagi.",
  onRetry,
  userId = "tamu",
  defaultPeriod = DEFAULT_PERIOD,
  onPeriodChange,
  description,
  emptyHint = "Pilih periode lain, atau tunggu sampai ada transaksi.",
}: ChartCardProps) {
  const [storedKind, setStoredKind] = useState<string | null>(null);
  const [period, setPeriod] = useState<Period>(defaultPeriod);
  const [view, setView] = useState<"grafik" | "tabel">("grafik");
  // Sampai pilihan tersimpan dibaca, kartu menampilkan kerangka supaya tidak berkedip
  // dengan jenis atau periode bawaan.
  const [ready, setReady] = useState(false);
  const notify = useRef(onPeriodChange);
  useEffect(() => {
    notify.current = onPeriodChange;
  });

  // Pulihkan pilihan setelah tampil di browser (alamat menang atas simpanan).
  useEffect(() => {
    let saved = null;
    try {
      saved = parseStoredChoice(localStorage.getItem(chartStorageKey(userId, id)));
    } catch {}
    const choice = readChartChoice(id, new URLSearchParams(window.location.search), saved);
    /* eslint-disable react-hooks/set-state-in-effect */
    if (choice.kind) setStoredKind(choice.kind);
    if (choice.period) setPeriod(choice.period);
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
    const changed = periodToNotify(choice.period, defaultPeriod);
    if (changed) notify.current?.(changed);
  }, [id, userId, defaultPeriod]);

  function persist(kind: ChartKind, p: Period) {
    try {
      localStorage.setItem(chartStorageKey(userId, id), JSON.stringify({ kind, period: p }));
    } catch {}
    const next = writeChartChoice(window.location.search.slice(1), id, { kind, period: p });
    window.history.replaceState(window.history.state, "", `${window.location.pathname}?${next}${window.location.hash}`);
  }

  const model = useMemo(() => {
    const base: ChartSeries[] = series?.length ? series : [{ key: "value", name: title }];
    const folded = foldSeries(base, rows);
    const values = folded.rows.flatMap((r) => folded.series.map((s) => Number(r[s.key] ?? 0)));
    const allowed = allowedKinds(shape, shape === "share" ? folded.rows.map((r) => Number(r.value ?? 0)) : values);
    return { ...folded, allowed, empty: rows.length === 0 || values.every((v) => v === 0) };
  }, [rows, series, shape, title]);

  const kind = resolveKind(storedKind, model.allowed);
  const multi = model.series.length > 1;

  function chooseKind(k: ChartKind) {
    setStoredKind(k);
    persist(k, period);
  }
  function choosePeriod(p: Period) {
    setPeriod(p);
    persist(kind, p);
    onPeriodChange?.(p);
  }

  // Kontrol tidak ikut tercetak (print:hidden); judul dan isi grafik tetap.
  const controls = (
    <div className="nw-chart-controls contents print:hidden">
      <PeriodPicker value={period} onChange={choosePeriod} label={`Periode ${title}`} />
      {model.allowed.length > 1 && (
        <select
          aria-label={`Jenis grafik ${title}`}
          value={kind}
          onChange={(e) => chooseKind(e.target.value as ChartKind)}
          className={cn(control, "w-auto! max-w-full pr-8")}
        >
          {model.allowed.map((k) => (
            <option key={k} value={k}>
              {KIND_LABEL[k]}
            </option>
          ))}
        </select>
      )}
      <div role="group" aria-label={`Tampilan ${title}`} className="flex">
        {(
          [
            ["grafik", "Grafik", BarChart3],
            ["tabel", "Tabel", Table2],
          ] as const
        ).map(([v, label, Icon], i) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => setView(v)}
            className={cn(
              "inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap border-[1.5px] border-line-strong px-3 text-sm font-medium",
              i === 0 ? "rounded-l-control" : "-ml-[1.5px] rounded-r-control",
              view === v ? "bg-ink text-surface" : "bg-surface text-ink",
            )}
          >
            <Icon aria-hidden className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>
    </div>
  );

  let body;
  if (state === "loading" || !ready) {
    body = (
      <div role="status" aria-label={`Memuat ${title}`}>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  } else if (state === "error") {
    body = <ErrorState message={errorMessage} onRetry={onRetry} />;
  } else if (model.empty) {
    body = <EmptyState title="Belum ada data" description={emptyHint} className="py-10" />;
  } else if (view === "tabel") {
    body = <ChartTable title={title} rows={model.rows} series={model.series} unit={unit} shape={shape} />;
  } else {
    body = (
      <div className="rounded-control border border-line bg-surface p-2 sm:p-3">
        {multi && (
          <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink" aria-label="Legenda">
            {model.series.map((s, i) => (
              <li key={s.key} className="flex min-w-0 items-center gap-2">
                <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: seriesColor(i) }} />
                <span className="min-w-0 break-words">{s.name}</span>
              </li>
            ))}
          </ul>
        )}
        <div role="group" aria-label={`Grafik ${title}. Lihat tabel untuk data lengkap.`}>
          <ChartBody shape={shape} kind={kind} rows={model.rows} series={model.series} unit={unit} />
        </div>
      </div>
    );
  }

  return (
    <Card className="flex flex-col" >
      <CardHeader title={title} description={description} actions={controls} />
      {body}
    </Card>
  );
}

function ChartTable({
  title,
  rows,
  series,
  unit,
  shape,
}: {
  title: string;
  rows: ChartRow[];
  series: ChartSeries[];
  unit: ChartUnit;
  shape: DataShape;
}) {
  const total = shape === "share" ? rows.reduce((s, r) => s + Number(r.value ?? 0), 0) : 0;
  return (
    <table className="w-full table-fixed border-collapse text-sm">
      <caption className="sr-only">{`Data ${title}`}</caption>
      <thead>
        <tr className="border-b-[1.5px] border-line-strong text-left text-ink">
          <th scope="col" className="py-2 pr-2 font-bold">
            Keterangan
          </th>
          {series.map((s) => (
            <th key={s.key} scope="col" className="break-words py-2 pl-2 text-right font-bold">
              {series.length === 1 ? "Nilai" : s.name}
            </th>
          ))}
          {shape === "share" && (
            <th scope="col" className="w-16 py-2 pl-2 text-right font-bold">
              Bagian
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-b border-line">
            <th scope="row" className="break-words py-2 pr-2 text-left font-normal text-ink">
              {r.label}
            </th>
            {series.map((s) => (
              <td key={s.key} className="break-words py-2 pl-2 text-right tabular-nums text-ink">
                {fmt(unit, Number(r[s.key] ?? 0))}
              </td>
            ))}
            {shape === "share" && (
              <td className="py-2 pl-2 text-right tabular-nums text-ink-muted">
                {total > 0 ? `${Math.round((Number(r.value) / total) * 100)}%` : "-"}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ChartBody({
  shape,
  kind,
  rows,
  series,
  unit,
}: {
  shape: DataShape;
  kind: ChartKind;
  rows: ChartRow[];
  series: ChartSeries[];
  unit: ChartUnit;
}) {
  const tip = <Tooltip content={(p) => <ChartTooltip {...(p as unknown as TipProps)} unit={unit} />} cursor={{ fill: "var(--color-soft)", opacity: 0.7 }} />;
  const hasNegative = rows.some((r) => series.some((s) => Number(r[s.key] ?? 0) < 0));
  const yAxis = <YAxis width="auto" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(v: number) => fmtShort(unit, v)} />;
  const grid = <CartesianGrid vertical={false} stroke="var(--nw-line)" />;
  const xAxis = (
    <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--nw-line)" }} tickFormatter={(v: string) => shortLabel(String(v))} minTickGap={12} interval="preserveStartEnd" />
  );
  const zero = hasNegative ? <ReferenceLine y={0} stroke="var(--color-ink-muted)" /> : null;

  if (kind === "donut" || kind === "pie") {
    const slices = foldSlices(rows.map((r) => ({ label: r.label, value: Number(r.value ?? 0) })));
    const total = slices.reduce((s, r) => s + r.value, 0);
    return (
      <div className="flex flex-col items-center gap-4">
        <div className="relative h-56 w-full max-w-72 shrink-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 240, height: 224 }}>
            <PieChart accessibilityLayer>
              <Pie
                data={slices}
                dataKey="value"
                nameKey="label"
                innerRadius={kind === "donut" ? "58%" : 0}
                outerRadius="92%"
                paddingAngle={slices.length > 1 ? 2 : 0}
                isAnimationActive={false}
               
              >
                {slices.map((s, i) => (
                  <Cell key={`${i}-${s.label}`} fill={seriesColor(s.colorIndex)} />
                ))}
              </Pie>
              {tip}
            </PieChart>
          </ResponsiveContainer>
          {kind === "donut" && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-12 text-center">
              <span className="text-xs text-ink-muted">Total</span>
              <span className="max-w-full break-words text-base font-bold tabular-nums text-ink">{fmtShort(unit, total)}</span>
            </div>
          )}
        </div>
        <ul className="w-full min-w-0 space-y-1 text-sm" aria-label="Rincian bagian">
          {slices.map((s, i) => (
            <li key={`${i}-${s.label}`} className="flex min-h-11 items-center gap-2 px-1 text-ink">
              <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: seriesColor(s.colorIndex) }} />
              <span className="min-w-0 flex-1 break-words">{s.label}</span>
              <span className="shrink-0 pl-2 text-right font-semibold tabular-nums">{fmt(unit, s.value)}</span>
              <span className="w-10 shrink-0 text-right tabular-nums text-ink-muted">{total > 0 ? `${Math.round((s.value / total) * 100)}%` : ""}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (kind === "hbar") {
    // Bagian dari total: tiap batang berwarna menurut datanya, paling banyak 8 lalu "Lainnya".
    const data = shape === "share" && series.length === 1
      ? foldSlices(rows.map((r) => ({ label: r.label, value: Number(r.value ?? 0) })), MAX_SERIES)
      : null;
    const plot = (data ?? rows) as ChartRow[];
    const height = Math.max(200, plot.length * (series.length * 18 + 18) + 40);
    return (
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 320, height }}>
          <BarChart data={plot} layout="vertical" accessibilityLayer barGap={2} margin={{ left: 0, right: 12 }}>
            <CartesianGrid horizontal={false} stroke="var(--nw-line)" />
            <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(v: number) => fmtShort(unit, v)} />
            <YAxis type="category" dataKey="label" width={96} tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--nw-line)" }} tickFormatter={(v: string) => shortLabel(String(v), 14)} interval={0} />
            {hasNegative && <ReferenceLine x={0} stroke="var(--color-ink-muted)" />}
            {tip}
            {series.map((s, i) => (
              <Bar key={s.key} dataKey={s.key} name={s.name} fill={seriesColor(i)} radius={[0, 4, 4, 0]} maxBarSize={20} isAnimationActive={false}>
                {data?.map((r, i) => <Cell key={`${i}-${r.label}`} fill={seriesColor(r.colorIndex)} />)}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  if (kind === "bar") {
    return (
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 320, height: 256 }}>
          <BarChart data={rows} accessibilityLayer barGap={2} margin={{ left: 0, right: 8, top: 8 }}>
            {grid}
            {xAxis}
            {yAxis}
            {zero}
            {tip}
            {series.map((s, i) => (
              <Bar key={s.key} dataKey={s.key} name={s.name} fill={seriesColor(i)} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 320, height: 256 }}>
        <LineChart data={rows} accessibilityLayer margin={{ left: 0, right: 12, top: 8 }}>
          {grid}
          {xAxis}
          {yAxis}
          {zero}
          {tip}
          {series.map((s, i) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={seriesColor(i)}
              strokeWidth={2}
              dot={{ r: 4, fill: seriesColor(i), stroke: "var(--nw-surface)", strokeWidth: 2 }}
              activeDot={{ r: 7, fill: seriesColor(i), stroke: "var(--nw-surface)", strokeWidth: 2 }}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
