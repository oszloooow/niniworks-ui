/**
 * Kamus teks Niniworks. Satu kata untuk satu arti:
 * - "Hapus": data hilang. "Batalkan": transaksi di-void, jejaknya tetap ada.
 * - Error: apa yang salah + cara memperbaiki.
 * - Teks kosong: sebut langkah berikutnya.
 */
export const copy = {
  save: "Simpan",
  cancel: "Batal",
  delete: "Hapus",
  void: "Batalkan",
  retry: "Coba lagi",
  saveFailed: "Gagal menyimpan. Periksa isian lalu coba lagi.",
  actionFailed: "Gagal diproses. Periksa koneksi lalu coba lagi.",
  empty: (noun: string) =>
    `Belum ada ${noun}. Tambah ${noun} pertama lewat tombol Tambah.`,
  deleteConfirm: (name: string) =>
    `Hapus ${name}? Data ini hilang dan tidak bisa dikembalikan.`,
  voidConfirm: (name: string) =>
    `Batalkan ${name}? Transaksi ditandai batal dan tetap tercatat di riwayat.`,
} as const;
