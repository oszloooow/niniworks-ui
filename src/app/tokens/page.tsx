"use client";

import { useState } from "react";
import { Inbox, Sparkles } from "lucide-react";
import { DemoShell } from "@/components/DemoShell";
import {
  Accordion,
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  Drawer,
  EmptyState,
  ErrorState,
  Modal,
  PageHeader,
  Skeleton,
  Tabs,
  useToast,
} from "@/ui/niniworks";

export default function TokensPage() {
  const { toast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [loadFailed, setLoadFailed] = useState(true);

  // Contoh: percobaan pertama gagal, berikutnya berhasil.
  async function remove() {
    await new Promise((done) => setTimeout(done, 1500));
    setAttempts((n) => n + 1);
    if (attempts === 0) throw new Error("Koneksi ke server terputus. Coba lagi.");
  }

  return (
    <DemoShell>
      <PageHeader
        title="Token & Komponen"
        description="Kumpulan elemen dasar Niniworks: kontras tinggi pada tombol, garis tegas bersudut 4px, target sentuh minimal 44px."
      />

      <div className="space-y-6">
        {/* Tombol & Badge */}
        <Card>
          <CardHeader
            title="Tombol & Badge Status"
            description="Tombol utama memakai turunan oranye gelap agar teks putih lolos standar kontras 4,5:1."
          />
          <div className="flex flex-wrap gap-2.5">
            <Button variant="primary">Simpan Data</Button>
            <Button variant="secondary">Batal</Button>
            <Button variant="soft">Tindakan Halus</Button>
            <Button variant="ghost">Lainnya</Button>
            <Button variant="danger">Hapus</Button>
            <Button variant="primary" loading>
              Menyimpan
            </Button>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Badge tone="accent" dot>Aktif</Badge>
            <Badge tone="success" dot>Lunas</Badge>
            <Badge tone="warning" dot>Menunggu</Badge>
            <Badge tone="danger" dot>Jatuh Tempo</Badge>
            <Badge tone="info" dot>Diproses</Badge>
            <Badge tone="neutral" dot={false}>Arsip</Badge>
          </div>
        </Card>

        {/* Modal, Drawer, Toast */}
        <Card>
          <CardHeader
            title="Dialog, Drawer & Notifikasi"
            description="Modal otomatis menjadi lembar dari bawah saat dibuka di layar HP."
          />
          <div className="flex flex-wrap gap-2.5">
            <Button onClick={() => setModalOpen(true)}>Buka Modal</Button>
            <Button variant="secondary" onClick={() => setDrawerOpen(true)}>
              Buka Drawer
            </Button>
            <Button
              variant="soft"
              onClick={() =>
                toast({
                  title: "Transaksi tersimpan",
                  description: "Stok gudang otomatis diperbarui.",
                  tone: "success",
                })
              }
            >
              Tampilkan Toast
            </Button>
          </div>
        </Card>

        {/* Tabs & Accordion */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Tabs (Bungkus Otomatis)" />
            <Tabs
              tabs={[
                {
                  id: "ringkas",
                  label: "Ringkasan",
                  content: (
                    <p className="text-sm text-ink-muted">
                      Tab membungkus ke baris berikutnya jika layar sempit, sehingga
                      tidak pernah memunculkan scroll horizontal.
                    </p>
                  ),
                },
                {
                  id: "riwayat",
                  label: "Riwayat",
                  content: (
                    <p className="text-sm text-ink-muted">
                      Semua mutasi penting dicatat oleh Owner atau Admin Toko.
                    </p>
                  ),
                },
                {
                  id: "cetak",
                  label: "Cetak",
                  content: (
                    <p className="text-sm text-ink-muted">
                      Saat dicetak ke PDF, sidebar, bottom bar, dan watermark otomatis
                      tersembunyi.
                    </p>
                  ),
                },
              ]}
            />
          </Card>

          <Card>
            <CardHeader title="Accordion" />
            <Accordion
              defaultOpenIds={["a1"]}
              items={[
                {
                  id: "a1",
                  title: "Kenapa tidak ada scroll horizontal?",
                  content:
                    "Tabel berubah jadi kartu di HP dan kolom sekunder masuk ke accordion Detail, sehingga staf lapangan cukup gulir ke bawah dengan satu jempol.",
                },
                {
                  id: "a2",
                  title: "Bagaimana jika klien beli putus?",
                  content:
                    "Komponen disalin ke repo klien dan watermark otomatis hilang ketika dibuka di domain milik klien sendiri.",
                },
              ]}
            />
          </Card>
        </div>

        {/* Empty State & Skeleton */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card padded={false}>
            <EmptyState
              icon={<Inbox />}
              title="Belum ada pengajuan minggu ini"
              description="Klik tombol di bawah untuk membuat pengajuan dana operasional baru."
              action={
                <Button leftIcon={<Sparkles className="h-4 w-4" />}>
                  Buat Pengajuan
                </Button>
              }
            />
          </Card>

          <Card>
            <CardHeader title="Skeleton Loading" />
            <div className="space-y-3">
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-5/6" />
              <Skeleton className="h-11 w-2/3" />
            </div>
          </Card>
        </div>

        {/* Keadaan gagal & konfirmasi */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card padded={false}>
            {loadFailed ? (
              <ErrorState message="Periksa koneksi internet, lalu coba lagi." onRetry={() => setLoadFailed(false)} />
            ) : (
              <EmptyState icon={<Inbox />} title="Data sudah dimuat" />
            )}
          </Card>

          <Card>
            <CardHeader title="Konfirmasi Hapus" description="Selalu menyebut nama data yang dihapus." />
            <Button variant="danger" onClick={() => setConfirmOpen(true)}>
              Hapus Data
            </Button>
            {attempts > 1 && <p className="mt-3 text-sm text-ink-muted">Dihapus {attempts - 1} kali</p>}
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Hapus barang?"
        itemName="Semen Portland 50 kg"
        confirmLabel="Ya, Hapus"
        onConfirm={remove}
        onClose={() => setConfirmOpen(false)}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Konfirmasi Tutup Kasir"
        description="Pastikan uang tunai di laci sudah sesuai sebelum menutup shift hari ini."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={() => {
                setModalOpen(false);
                toast({ title: "Shift kasir ditutup", tone: "success" });
              }}
            >
              Ya, Tutup Shift
            </Button>
          </>
        }
      >
        Total kas tercatat hari ini sebesar <strong>Rp 8.450.000</strong>.
      </Modal>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Filter Lanjutan"
        side="right"
      >
        <p className="text-sm text-ink-muted">
          Panel geser ini nyaman dipakai untuk detail nota, filter tambahan, atau
          quick-add master data tanpa meninggalkan halaman.
        </p>
      </Drawer>
    </DemoShell>
  );
}
