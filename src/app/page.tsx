"use client";

import Link from "next/link";
import {
  Check,
  Copy,
  Package,
  ReceiptText,
  TrendingUp,
  Users,
} from "lucide-react";
import { useState } from "react";
import { DemoShell } from "@/components/DemoShell";
import {
  Badge,
  Button,
  buttonClass,
  Card,
  CardHeader,
  PageHeader,
  StatCard,
  formatRupiah,
  useToast,
} from "@/ui/niniworks";

const INSTALL_CMD =
  "npx shadcn@latest add https://template.niniworks.com/r/niniworks-base.json";

const CONTOH_AKSEN = [
  ":root {",
  // nini-ignore: teks contoh CSS yang ditampilkan ke pembaca, bukan warna yang dipakai
  "  --nw-accent: #059669; /* cukup 1 variabel */",
  "}",
].join("\n");

export default function HomePage() {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  async function copyInstall() {
    try {
      await navigator.clipboard.writeText(INSTALL_CMD);
      setCopied(true);
      toast({ title: "Perintah disalin", description: "Siap ditempel di terminal app baru." });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Gagal menyalin", tone: "warning" });
    }
  }

  return (
    <DemoShell>
      <PageHeader
        title="Beranda Operasional"
        description="Contoh tampilan ringkasan harian memakai bahasa visual Niniworks: Plus Jakarta Sans, garis tinta di atas kertas, tanpa scroll horizontal di HP, tablet, maupun desktop."
        actions={
          <>
            <Link href="/form" className={buttonClass("primary")}>
              Catat Transaksi
            </Link>
            <Link href="/data" className={buttonClass("secondary")}>
              Lihat Tabel
            </Link>
          </>
        }
      />

      {/* Ringkasan Angka */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Penjualan Hari Ini"
          value={formatRupiah(18450000)}
          hint="+12% dibanding kemarin"
          tone="accent"
          icon={<TrendingUp />}
        />
        <StatCard
          label="Nota Selesai"
          value="42"
          hint="36 lunas · 6 tempo"
          tone="success"
          icon={<ReceiptText />}
        />
        <StatCard
          label="Stok Menipis"
          value="7 item"
          hint="Perlu order ke supplier"
          tone="warning"
          icon={<Package />}
        />
        <StatCard
          label="Staf Bertugas"
          value="6 peran"
          hint="Kasir, Gudang, Kurir"
          tone="info"
          icon={<Users />}
        />
      </div>

      {/* Cara Pasang Registry */}
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Pasang ke App Baru (1 Perintah)"
            description="Komponen disalin langsung ke folder proyek app, sehingga klien beli putus 100% mandiri tanpa ketergantungan paket privat."
            actions={<Badge tone="accent" dot={false}>Registry v0.1.0</Badge>}
          />
          <div className="flex flex-col gap-3 rounded-control border border-line bg-canvas p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <code
              title={INSTALL_CMD}
              className="min-w-0 truncate font-mono text-xs text-ink"
            >
              {INSTALL_CMD}
            </code>
            <Button
              size="sm"
              variant="secondary"
              onClick={copyInstall}
              leftIcon={copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
              className="shrink-0"
            >
              {copied ? "Tersalin" : "Salin"}
            </Button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2 text-xs text-ink-muted">
            <Badge tone="neutral" dot={false}>niniworks-base</Badge>
            <Badge tone="neutral" dot={false}>app-shell</Badge>
            <Badge tone="neutral" dot={false}>data-table</Badge>
            <Badge tone="neutral" dot={false}>form-kit</Badge>
            <Badge tone="neutral" dot={false}>feedback</Badge>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title="Ganti Aksen Per Klien"
            description="Coba klik bulatan warna di pojok kanan atas untuk melihat semua tombol, fokus, dan menu aktif berubah serentak."
          />
          <pre className="overflow-x-hidden whitespace-pre-wrap break-words rounded-control border border-line bg-canvas p-3.5 font-mono text-xs text-ink">
{CONTOH_AKSEN}
          </pre>
        </Card>
      </div>
    </DemoShell>
  );
}
