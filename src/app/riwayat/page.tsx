"use client";

import { useState } from "react";
import { DemoShell } from "@/components/DemoShell";
import { Button } from "@/ui/niniworks";
import { AuditScreen, type AuditEntry } from "@/ui/niniworks/pages/audit-screen";

const ACTIONS = ["Mengundang pengguna", "Menonaktifkan akun", "Mengubah pengaturan usaha", "Masuk ke aplikasi", "Mengganti password"];
const ENTRIES: AuditEntry[] = Array.from({ length: 24 }, (_, i) => ({
  id: `a${i + 1}`,
  at: `2026-12-${String(14 - (i % 7)).padStart(2, "0")}T${String(8 + (i % 10)).padStart(2, "0")}:15:00+07:00`,
  actor: ["Owner Demo", "Sari Wulandari", "Budi Santoso"][i % 3],
  action: ACTIONS[i % ACTIONS.length],
  target: ["Dewi Lestari", "Agus Pratama", "Toko Contoh", "-", "-"][i % 5],
  result: i % 9 === 4 ? "gagal" : "berhasil",
}));

export default function RiwayatPage() {
  const [error, setError] = useState<string | null>(null);
  return (
    <DemoShell pageTitle="Riwayat Aktivitas">
      <div className="mb-4">
        <Button variant="ghost" onClick={() => setError("Periksa koneksi internet, lalu coba lagi.")}>
          Simulasi gagal
        </Button>
      </div>
      <AuditScreen entries={ENTRIES} error={error} onRetry={() => setError(null)} />
    </DemoShell>
  );
}
