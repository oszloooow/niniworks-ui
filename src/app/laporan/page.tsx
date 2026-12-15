"use client";

import { useEffect, useMemo, useState } from "react";
import { DemoShell } from "@/components/DemoShell";
import { ChartCard } from "@/ui/niniworks/chart/chart-card";
import { DEFAULT_PERIOD, type Period } from "@/ui/niniworks/chart/chart-rules";
import { periodRange } from "@/ui/niniworks/report/excel";
import { ReportScreen, type ReportColumn } from "@/ui/niniworks/report/report-screen";
import { Button, Skeleton } from "@/ui/niniworks";

interface SaleRow extends Record<string, unknown> {
  id: string;
  tanggal: string;
  pelanggan: string;
  kategori: string;
  qty: number;
  total: number;
}

const COLUMNS: ReportColumn[] = [
  { header: "Tanggal", key: "tanggal", kind: "date" },
  { header: "Pelanggan", key: "pelanggan", kind: "text" },
  { header: "Kategori", key: "kategori", kind: "text" },
  { header: "Jumlah", key: "qty", kind: "number" },
  { header: "Total", key: "total", kind: "money" },
];

const NAMES = ["Budi Santoso", "Siti Aminah", "=HYPERLINK(\"http://contoh.test\")", "Warung Bu Tini", "+62 812 0000", "CV Maju Jaya", "@toko-sebelah", "-Pelanggan Umum"];
const CATS = ["Minuman", "Makanan", "Camilan"];

function makeRows(n: number, to: string): SaleRow[] {
  const end = new Date(`${to}T12:00:00Z`).getTime();
  return Array.from({ length: n }, (_, i) => ({
    id: `internal-${i}`,
    tanggal: new Date(end - (i % 28) * 86_400_000).toISOString().slice(0, 10),
    pelanggan: NAMES[i % NAMES.length],
    kategori: CATS[i % CATS.length],
    qty: (i % 9) + 1,
    total: ((i % 9) + 1) * 15_000 + (i % 5 === 0 ? -5_000 : 0),
  }));
}

export default function LaporanPage() {
  const [period, setPeriod] = useState<Period>(DEFAULT_PERIOD);
  const [many, setMany] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [fail, setFail] = useState(false);
  // "Hari ini" dibaca sesudah mount: Next 16 (cacheComponents) melarang new Date() saat prerender,
  // dan hasil prerender akan membawa tanggal saat build.
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(new Date());
  }, []);
  const range = useMemo(() => (now ? periodRange(period, now) : { from: "", to: "" }), [period, now]);
  const rows = useMemo(() => (empty || !now ? [] : makeRows(many ? 10_050 : 250, range.to)), [many, empty, now, range.to]);
  const sum = rows.reduce((a, r) => a + r.total, 0);

  if (!now) {
    return (
      <DemoShell pageTitle="Laporan" breadcrumbs={[{ label: "Beranda", href: "/" }, { label: "Laporan" }]}>
        <Skeleton className="h-64 w-full" />
      </DemoShell>
    );
  }

  return (
    <DemoShell pageTitle="Laporan" breadcrumbs={[{ label: "Beranda", href: "/" }, { label: "Laporan" }]}>
      <div className="no-print mb-4 flex flex-wrap gap-2">
        <Button variant="ghost" onClick={() => setMany((v) => !v)}>
          {many ? "Pakai 250 baris" : "Simulasi data sangat banyak"}
        </Button>
        <Button variant="ghost" onClick={() => setEmpty((v) => !v)}>
          {empty ? "Tampilkan data" : "Simulasi tanpa data"}
        </Button>
        <Button variant="ghost" onClick={() => setFail(true)}>
          Simulasi gagal
        </Button>
      </div>
      <ReportScreen
        title="Laporan Penjualan"
        business="Toko Maju Jaya"
        period={period}
        onPeriodChange={setPeriod}
        range={range}
        activeFilters={["Semua kategori"]}
        stats={[
          { label: "Total penjualan", value: `Rp ${sum.toLocaleString("id-ID")}` },
          { label: "Transaksi", value: rows.length.toLocaleString("id-ID") },
        ]}
        charts={
          <ChartCard
            id="laporan-tren"
            title="Penjualan harian"
            shape="trend"
            userId="demo"
            rows={Array.from({ length: 7 }, (_, i) => ({ label: `${i + 1} Des`, value: 3_000_000 + i * 400_000 }))}
          />
        }
        columns={COLUMNS}
        rows={rows}
        rowKey={(r) => r.id}
        error={fail ? "Periksa koneksi internet, lalu coba lagi." : null}
        onRetry={() => setFail(false)}
      />
    </DemoShell>
  );
}
