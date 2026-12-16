"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DemoShell } from "@/components/DemoShell";
import {
  Button,
  DataTable,
  FormOverlay,
  Input,
  PageHeader,
  Select,
  formatRupiah,
  readListState,
  useToast,
  type ColumnDef,
} from "@/ui/niniworks";

interface Row {
  id: string;
  nomor: string;
  total: number;
  status: "Lunas" | "Tempo";
}

const ROWS: Row[] = Array.from({ length: 36 }, (_, i) => ({
  id: `r-${i + 1}`,
  nomor: `INV-2026-${String(101 + i).padStart(4, "0")}`,
  total: 100000 + ((i * 37) % 11) * 25000,
  status: i % 3 === 0 ? "Tempo" : "Lunas",
}));

const COLUMNS: ColumnDef<Row>[] = [
  { key: "nomor", header: "Nomor", accessor: (r) => r.nomor },
  {
    key: "total",
    header: "Total",
    align: "right",
    accessor: (r) => r.total,
    cell: (r) => <span className="tabular-nums">{formatRupiah(r.total)}</span>,
  },
  { key: "status", header: "Status", accessor: (r) => r.status },
];

export default function PerilakuPage() {
  const { toast } = useToast();
  const router = useRouter();
  const [mounted, setMounted] = useState(true);
  const [noRetry, setNoRetry] = useState(false);
  const [mode, setMode] = useState<null | "modal" | "drawer">(null);
  const [nama, setNama] = useState("");
  const [saves, setSaves] = useState(0);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setStatus(readListState(new URLSearchParams(window.location.search)).filters.status ?? "");
  }, []);

  function show(next: "modal" | "drawer") {
    setNama("");
    setMode(next);
  }

  async function save() {
    setSaves((n) => n + 1);
    await new Promise((r) => setTimeout(r, 300));
    if (nama === "gagal") throw new Error("Gagal menyimpan. Periksa koneksi, lalu coba lagi.");
    // Galat pemrograman: pesannya tidak boleh sampai ke pengguna.
    if (nama === "teknis") throw new TypeError("Cannot read properties of undefined (reading 'id')");
    toast({ title: "Pengguna disimpan" });
  }

  const visible = status ? ROWS.filter((r) => r.status === status) : ROWS;

  return (
    <DemoShell
      pageTitle="Perilaku layar"
      breadcrumbs={[{ label: "Beranda", href: "/" }, { label: "Perilaku layar" }]}
    >
      <PageHeader title="Perilaku Layar" description="Form, toast, breadcrumb, dan alamat yang menyimpan keadaan daftar." />

      <div className="mb-6 flex flex-wrap gap-2">
        <Button onClick={() => show("modal")}>Tambah pengguna</Button>
        <Button variant="secondary" onClick={() => show("drawer")}>Ubah pengguna</Button>
        <Button variant="secondary" onClick={() => toast({ title: "Transaksi disimpan" })}>Toast berhasil</Button>
        <Button
          variant="secondary"
          onClick={() => toast({ title: "Gagal menyimpan transaksi", description: "Periksa koneksi.", tone: "danger" })}
        >
          Toast gagal
        </Button>
        <Button
          variant="secondary"
          onClick={() => [1, 2, 3, 4].forEach((n) => toast({ title: `Toast ${n}`, tone: "info" }))}
        >
          Empat toast
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            toast({
              title: "Pengguna dihapus",
              action: { label: "Urungkan", onClick: () => toast({ title: "Pengguna dipulihkan" }) },
            })
          }
        >
          Hapus dan urungkan
        </Button>
        <Button variant="ghost" onClick={() => { setError(null); setLoading(true); }}>Simulasi memuat</Button>
        <Button variant="ghost" onClick={() => { setLoading(false); setNoRetry(false); setError("Periksa koneksi internet, lalu coba lagi."); }}>
          Simulasi gagal
        </Button>
        <Button variant="ghost" onClick={() => { setLoading(false); setNoRetry(true); setError("Layanan sedang dipelihara."); }}>
          Gagal tanpa ulang
        </Button>
      </div>
      <p className="sr-only" data-testid="hitungan-simpan">{saves}</p>

      <DataTable
        rows={visible}
        columns={COLUMNS}
        rowKey={(r) => r.id}
        defaultPageSize={10}
        pageSizeOptions={[10]}
        allowDensityToggle={false}
        urlState
        filters={{ status }}
        loading={loading}
        error={error}
        onRetry={noRetry ? undefined : () => { setError(null); setLoading(false); }}
        toolbarExtra={
          <div className="min-w-40">
            <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Semua</option>
              <option value="Lunas">Lunas</option>
              <option value="Tempo">Tempo</option>
            </Select>
          </div>
        }
      />

      {mounted && (["modal", "drawer"] as const).map((v) => (
        <FormOverlay
          key={v}
          open={mode === v}
          variant={v}
          title={v === "modal" ? "Tambah pengguna" : "Ubah pengguna"}
          dirty={nama !== ""}
          onClose={() => {
            setMode(null);
            if (nama === "pindah") router.push("/data/");
          }}
          onSubmit={save}
        >
          <Input label="Nama" value={nama} onChange={(e) => setNama(e.target.value)} />
          <Button
            variant="ghost"
            onClick={() => toast({ title: "Dari dalam form", tone: "info" })}
          >
            Tampilkan toast
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setMounted(false);
              setTimeout(() => { setMode(null); setMounted(true); }, 1500);
            }}
          >
            Lepas form
          </Button>
        </FormOverlay>
      ))}
    </DemoShell>
  );
}
