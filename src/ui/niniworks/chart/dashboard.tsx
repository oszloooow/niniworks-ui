"use client";

import { useCallback, useState, type ReactNode } from "react";
import { StatCard } from "../card";
import { ChartCard, type ChartCardProps } from "./chart-card";
import { DEFAULT_PERIOD, type ChartRow, type ChartSeries, type DataShape, type Period } from "./chart-rules";

export interface DashboardStat {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
}

export interface DashboardChart {
  id: string;
  title: string;
  shape: DataShape;
  unit?: ChartCardProps["unit"];
  description?: string;
  series?: ChartSeries[];
  /** Data menurut periode yang dipilih pengguna. */
  rowsFor: (period: Period) => ChartRow[];
  state?: ChartCardProps["state"];
  onRetry?: () => void;
}

/**
 * Kartu angka dan grafik. Pengguna hanya mengganti periode dan jenis grafik per kartu;
 * susunan kartu tetap (tidak bisa digeser atau ditambah).
 */
export function Dashboard({ userId, stats, charts }: { userId: string; stats: DashboardStat[]; charts: DashboardChart[] }) {
  const [periods, setPeriods] = useState<Record<string, Period>>({});
  const setPeriod = useCallback((id: string, p: Period) => setPeriods((prev) => (prev[id] === p ? prev : { ...prev, [id]: p })), []);
  return (
    <div className="min-w-0 space-y-6">
      {stats.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((s) => (
            <StatCard key={s.label} {...s} />
          ))}
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {charts.map((c) => (
          <ChartCard
            key={c.id}
            id={c.id}
            title={c.title}
            shape={c.shape}
            unit={c.unit}
            description={c.description}
            series={c.series}
            rows={c.rowsFor(periods[c.id] ?? DEFAULT_PERIOD)}
            state={c.state}
            onRetry={c.onRetry}
            userId={userId}
            onPeriodChange={(p) => setPeriod(c.id, p)}
          />
        ))}
      </div>
    </div>
  );
}
