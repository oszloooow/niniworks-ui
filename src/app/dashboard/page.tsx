"use client";

import { useState } from "react";
import { DemoShell } from "@/components/DemoShell";
import { Button } from "@/ui/niniworks";
import { Dashboard, type DashboardChart } from "@/ui/niniworks/chart/dashboard";
import type { ChartRow, Period } from "@/ui/niniworks/chart/chart-rules";

const POINTS: Record<Period, number> = { "7h": 7, "30h": 10, "3b": 12, "12b": 12 };
const label = (p: Period, i: number) =>
  p === "3b" || p === "12b" ? ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"][i] : `${i + 1} Des`;
const wave = (i: number, base: number, amp: number, seed: number) => Math.round(base + amp * Math.sin(i * 1.3 + seed));

const sales = (p: Period): ChartRow[] =>
  Array.from({ length: POINTS[p] }, (_, i) => ({ label: label(p, i), penjualan: wave(i, 4_200_000, 1_500_000, 0), pengeluaran: wave(i, 2_400_000, 900_000, 2) }));

const categories = (p: Period): ChartRow[] =>
  ["Kopi susu gula aren dingin", "Roti bakar", "Nasi goreng", "Teh", "Camilan", "Es krim", "Paket hemat keluarga besar"].map((l, i) => ({
    label: l,
    value: wave(i, 900_000 * (p === "7h" ? 1 : 4), 400_000, i),
  }));

const payments = (): ChartRow[] =>
  ["Tunai", "QRIS", "Transfer bank", "Kartu debit", "Kartu kredit", "Voucher", "Dompet digital", "Lainnya lagi"].map((l, i) => ({ label: l, value: (8 - i) * 1_300_000 }));

const profit = (p: Period): ChartRow[] =>
  Array.from({ length: POINTS[p] }, (_, i) => ({ label: label(p, i), value: wave(i, 300_000, 900_000, 1) }));

const cashGap = (): ChartRow[] => [
  { label: "Kas utama", value: 450_000 },
  { label: "Kas kecil", value: -120_000 },
  { label: "Bank", value: 2_800_000 },
];

const huge = (): ChartRow[] =>
  ["2022", "2023", "2024", "2025", "2026"].map((l, i) => ({ label: l, value: 1_250_000_000_000 * (i + 1) }));

const one = (): ChartRow[] => [{ label: "15 Des", value: 3_750_000 }];

export default function DashboardPage() {
  const [fail, setFail] = useState(false);
  const [loading, setLoading] = useState(false);
  const retry = () => setFail(false);

  const charts: DashboardChart[] = [
    {
      id: "penjualan",
      title: "Penjualan dan pengeluaran",
      shape: "trend",
      series: [
        { key: "penjualan", name: "Penjualan" },
        { key: "pengeluaran", name: "Pengeluaran" },
      ],
      rowsFor: sales,
      state: loading ? "loading" : fail ? "error" : "ready",
      onRetry: retry,
    },
    { id: "kategori", title: "Penjualan per kategori", shape: "compare", rowsFor: categories },
    { id: "pembayaran", title: "Penerimaan per metode bayar", description: "Delapan metode, irisan kecil digabung ke Lainnya.", shape: "share", rowsFor: payments },
    { id: "laba", title: "Laba bersih (ada nilai negatif)", shape: "trend", rowsFor: profit },
    { id: "selisih", title: "Selisih kas (ada nilai negatif)", shape: "share", rowsFor: cashGap },
    { id: "omzet", title: "Omzet jaringan (angka sangat besar)", shape: "trend", rowsFor: huge },
    { id: "satu", title: "Satu titik data", shape: "trend", rowsFor: one },
    { id: "kosong", title: "Belum ada transaksi", shape: "trend", rowsFor: () => [] },
  ];

  return (
    <DemoShell pageTitle="Dashboard" breadcrumbs={[{ label: "Beranda", href: "/" }, { label: "Dashboard" }]}>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button variant="ghost" onClick={() => setLoading((v) => !v)}>
          {loading ? "Selesai memuat" : "Simulasi memuat"}
        </Button>
        <Button variant="ghost" onClick={() => setFail(true)}>
          Simulasi gagal
        </Button>
      </div>
      <Dashboard
        userId="demo"
        stats={[
          { label: "Penjualan hari ini", value: "Rp 4.250.000", hint: "+8% dari kemarin" },
          { label: "Transaksi", value: "128", hint: "hari ini" },
          { label: "Laba bulan ini", value: "Rp 31.800.000" },
          { label: "Stok menipis", value: "6 produk" },
        ]}
        charts={charts}
      />
    </DemoShell>
  );
}
