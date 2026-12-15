"use client";

import { Badge, type BadgeTone } from "../badge";
import { PageHeader } from "../card";
import { DataTable, type ColumnDef } from "../data-table";
import { formatTanggalWaktu } from "../format";

export interface AuditEntry {
  id: string;
  /** ISO 8601. */
  at: string;
  actor: string;
  /** Kalimat aksi, mis. "Mengundang pengguna". */
  action: string;
  /** Data yang terkena, mis. nama pengguna. */
  target: string;
  result: "berhasil" | "gagal";
}

const TONE: Record<AuditEntry["result"], BadgeTone> = { berhasil: "success", gagal: "danger" };

const COLUMNS: ColumnDef<AuditEntry>[] = [
  {
    key: "at",
    header: "Waktu",
    priority: 1,
    accessor: (r) => r.at,
    cell: (r) => <span className="whitespace-nowrap tabular-nums">{formatTanggalWaktu(r.at)}</span>,
  },
  { key: "actor", header: "Pelaku", priority: 1, accessor: (r) => r.actor },
  { key: "action", header: "Aksi", priority: 1, accessor: (r) => r.action },
  { key: "target", header: "Data", priority: 2, accessor: (r) => r.target },
  {
    key: "result",
    header: "Hasil",
    priority: 2,
    accessor: (r) => r.result,
    cell: (r) => <Badge tone={TONE[r.result]}>{r.result === "berhasil" ? "Berhasil" : "Gagal"}</Badge>,
  },
];

/**
 * Riwayat aktivitas, hanya baca. Catatannya ditulis server; layar ini tidak mengubahnya.
 * Isi catatan (aksi, data) TIDAK BOLEH memuat password, token, atau kode OTP, dalam bentuk apa pun.
 */
export function AuditScreen({
  entries,
  loading,
  error,
  onRetry,
}: {
  entries: AuditEntry[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}) {
  return (
    <>
      <PageHeader title="Riwayat Aktivitas" description="Siapa melakukan apa dan kapan. Catatan ini tidak bisa diubah." />
      <DataTable
        rows={entries}
        columns={COLUMNS}
        rowKey={(r) => r.id}
        searchPlaceholder="Cari pelaku atau aksi..."
        emptyTitle="Belum ada aktivitas"
        emptyDescription="Aktivitas pengguna akan tercatat di sini begitu ada yang masuk atau mengubah data."
        loading={loading}
        error={error}
        onRetry={onRetry}
        urlState
        caption="Riwayat aktivitas"
      />
    </>
  );
}
