"use client";

import { DemoShell } from "@/components/DemoShell";
import { ErrorScreen } from "@/ui/niniworks/pages/system-screen";

// Catatan: situs demo ini statis, jadi berkas ini tidak bisa dijalankan di sini (lihat /galat sebagai
// tiruannya). Di aplikasi server: `error.digest` dipakai untuk mencocokkan log, `error.message` jangan ditampilkan.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <DemoShell pageTitle="Terjadi kesalahan">
      <ErrorScreen onRetry={reset} digest={error.digest} />
    </DemoShell>
  );
}
