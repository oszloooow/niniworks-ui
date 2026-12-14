"use client";

import { DemoShell } from "@/components/DemoShell";
import {
  Badge,
  DataTable,
  PageHeader,
  formatRupiah,
  formatTanggal,
  type BadgeTone,
  type ColumnDef,
} from "@/ui/niniworks";

interface OrderRow {
  id: string;
  nomor: string;
  tanggal: string;
  kategori: string;
  pelaksana: string;
  metode: string;
  total: number;
  status: "Lunas" | "Tempo" | "Diproses" | "Jatuh Tempo";
}

const STATUS_TONE: Record<OrderRow["status"], BadgeTone> = {
  Lunas: "success",
  Tempo: "warning",
  Diproses: "info",
  "Jatuh Tempo": "danger",
};

const SAMPLE_ROWS: OrderRow[] = Array.from({ length: 18 }, (_, i) => {
  const n = i + 1;
  const statuses: OrderRow["status"][] = ["Lunas", "Tempo", "Diproses", "Jatuh Tempo"];
  const roles = ["Kasir", "Admin Toko", "Gudang", "Kurir", "Owner"];
  const cats = ["Material Bangunan", "Perlengkapan Proyek", "Catering Harian", "Operasional Kantor"];
  const methods = ["Transfer BCA", "Tunai Kasir", "QRIS Toko", "Tempo 14 Hari"];
  return {
    id: `row-${n}`,
    nomor: `INV-2026-${String(100 + n).padStart(4, "0")}`,
    tanggal: `2026-12-${String((n % 14) + 1).padStart(2, "0")}T09:30:00+07:00`,
    kategori: cats[i % cats.length],
    pelaksana: roles[i % roles.length],
    metode: methods[i % methods.length],
    total: 450000 + n * 375000,
    status: statuses[i % statuses.length],
  };
});

const COLUMNS: ColumnDef<OrderRow>[] = [
  {
    key: "nomor",
    header: "No. Nota",
    priority: 1,
    accessor: (r) => r.nomor,
    cell: (r) => <span className="font-semibold tabular-nums">{r.nomor}</span>,
  },
  {
    key: "kategori",
    header: "Kategori",
    priority: 1,
    accessor: (r) => r.kategori,
  },
  {
    key: "total",
    header: "Total",
    priority: 1,
    align: "right",
    accessor: (r) => r.total,
    cell: (r) => (
      <span className="whitespace-nowrap font-semibold tabular-nums">
        {formatRupiah(r.total)}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    priority: 1,
    accessor: (r) => r.status,
    cell: (r) => (
      <Badge tone={STATUS_TONE[r.status]} dot>
        {r.status}
      </Badge>
    ),
  },
  {
    key: "tanggal",
    header: "Tanggal",
    priority: 2,
    accessor: (r) => r.tanggal,
    cell: (r) => (
      <span className="tabular-nums text-ink-muted">
        {formatTanggal(r.tanggal)}
      </span>
    ),
  },
  {
    key: "pelaksana",
    header: "Dicatat Oleh",
    priority: 2,
    accessor: (r) => r.pelaksana,
  },
  {
    key: "metode",
    header: "Pembayaran",
    priority: 3,
    accessor: (r) => r.metode,
  },
];

export default function DataPage() {
  return (
    <DemoShell>
      <PageHeader
        title="Daftar Transaksi"
        description="Coba perkecil layar ke ukuran HP: tabel otomatis berubah menjadi kartu dengan detail di accordion, tetap mendukung cari multi-kolom, urutkan, dan pagination."
      />

      <DataTable
        rows={SAMPLE_ROWS}
        columns={COLUMNS}
        rowKey={(r) => r.id}
        searchPlaceholder="Cari nota, kategori, status..."
        defaultPageSize={10}
      />
    </DemoShell>
  );
}
