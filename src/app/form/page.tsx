"use client";

import { useState, type FormEvent } from "react";
import { DemoShell } from "@/components/DemoShell";
import {
  Button,
  Checkbox,
  DecimalInput,
  FormActions,
  FormGrid,
  FormSection,
  Input,
  MoneyInput,
  PageHeader,
  Select,
  Switch,
  Textarea,
  useToast,
} from "@/ui/niniworks";

export default function FormPage() {
  const { toast } = useToast();
  const [judul, setJudul] = useState("");
  const [kategori, setKategori] = useState("operasional");
  const [nominal, setNominal] = useState<number | null>(1250000);
  const [jumlah, setJumlah] = useState<number | null>(null);
  const [catatan, setCatatan] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [konfirmasi, setKonfirmasi] = useState(true);
  const [errors, setErrors] = useState<{ judul?: string; nominal?: string }>({});

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: { judul?: string; nominal?: string } = {};
    if (!judul.trim()) next.judul = "Nama transaksi wajib diisi.";
    if (!nominal || nominal <= 0) next.nominal = "Nominal harus lebih dari 0.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    toast({
      title: "Transaksi dicatat",
      description: `${judul} berhasil disimpan.`,
      tone: "success",
    });
    setJudul("");
    setJumlah(null);
    setCatatan("");
  }

  return (
    <DemoShell>
      <PageHeader
        title="Catat Transaksi Baru"
        description="Pola form anti-ribet: bahasa operasional sehari-hari, bagian tambahan dilipat dalam accordion, dan tombol simpan menempel di bawah layar."
      />

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <FormSection
          title="Informasi Utama"
          description="Isi detail singkat agar laporan harian langsung terhitung otomatis."
        >
          <FormGrid>
            <Input
              label="Keperluan / Nama Transaksi"
              placeholder="Contoh: Pembelian semen 20 sak"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              error={errors.judul}
              required
            />
            <Select
              label="Kategori"
              value={kategori}
              onChange={(e) => setKategori(e.target.value)}
              hint="Opsi ini nantinya berasal dari Master Data dinamis."
            >
              <option value="operasional">Operasional Lapangan</option>
              <option value="material">Pembelian Material</option>
              <option value="upah">Upah Harian</option>
              <option value="transport">Transport & Kurir</option>
            </Select>
            <MoneyInput
              label="Nominal"
              value={nominal}
              onValueChange={setNominal}
              error={errors.nominal}
              required
            />
            <DecimalInput
              label="Jumlah"
              value={jumlah}
              onValueChange={setJumlah}
              hint="Boleh pakai koma, misalnya 2,5."
            />
            <Select label="Akun Pembayaran" defaultValue="kas">
              <option value="kas">Kas Kecil Toko</option>
              <option value="bca">Rekening BCA Operasional</option>
              <option value="mandiri">Rekening Mandiri</option>
            </Select>
          </FormGrid>
        </FormSection>

        <FormSection
          title="Catatan & Pengaturan Tambahan"
          description="Opsional — dilipat secara default di layar kecil agar form tetap ringkas."
          collapsible
          defaultOpen={false}
        >
          <div className="space-y-4">
            <Textarea
              label="Catatan Pelaksana"
              placeholder="Tulis keterangan nomor surat jalan atau lokasi kirim..."
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
            />
            <Switch
              checked={urgent}
              onCheckedChange={setUrgent}
              label="Prioritas cair hari ini"
              description="Tandai agar Admin Keuangan memproses lebih dulu."
            />
            <Checkbox
              label="Sudah sesuai nota fisik dari lapangan"
              checked={konfirmasi}
              onChange={(e) => setKonfirmasi(e.target.checked)}
            />
          </div>
        </FormSection>

        <FormActions>
          <Button
            variant="secondary"
            onClick={() => {
              setJudul("");
              setNominal(null);
              setJumlah(null);
              setErrors({});
            }}
          >
            Reset
          </Button>
          <Button type="submit">Simpan Transaksi</Button>
        </FormActions>
      </form>
    </DemoShell>
  );
}
