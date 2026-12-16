import Link from "next/link";
import { BrandFooter } from "../brand-footer";

/** Penanda isi yang wajib diganti pemilik aplikasi. */
export const LEGAL_PLACEHOLDER = "[ISI";

export interface LegalSection {
  title: string;
  body: string[];
}

/**
 * TEMPLAT halaman syarat dan ketentuan. Bukan nasihat hukum dan bukan teks jadi: setiap bagian
 * bertanda [ISI ...] wajib diganti pemilik aplikasi (sebaiknya ditinjau penasihat hukum) sebelum
 * register dibuka untuk umum. Hapus bagian yang tidak berlaku.
 */
export const TERMS_TEMPLATE: LegalSection[] = [
  {
    title: "Tentang layanan",
    body: ["[ISI: nama usaha atau pemilik aplikasi, alamat, dan layanan yang diberikan aplikasi ini.]"],
  },
  {
    title: "Akun",
    body: [
      "[ISI: siapa yang boleh mendaftar, data apa yang wajib benar, dan siapa yang bertanggung jawab menjaga password.]",
      "[ISI: dalam keadaan apa akun bisa dinonaktifkan oleh pengelola.]",
    ],
  },
  {
    title: "Penggunaan yang tidak diizinkan",
    body: ["[ISI: hal-hal yang tidak boleh dilakukan pengguna di aplikasi ini.]"],
  },
  {
    title: "Pembayaran",
    body: ["[ISI bila ada pembayaran: harga, cara bayar, dan pengembalian dana. Hapus bagian ini bila tidak ada.]"],
  },
  {
    title: "Perubahan syarat",
    body: ["[ISI: cara pengguna diberi tahu bila syarat ini berubah.]"],
  },
  {
    title: "Kontak",
    body: ["[ISI: email atau nomor yang bisa dihubungi untuk pertanyaan tentang syarat ini.]"],
  },
];

/**
 * TEMPLAT halaman kebijakan privasi. Bukan nasihat hukum: tulis hanya yang benar-benar dilakukan
 * aplikasi ini, ganti setiap [ISI ...], dan periksa kewajiban hukum yang berlaku bersama penasihat hukum.
 */
export const PRIVACY_TEMPLATE: LegalSection[] = [
  {
    title: "Data yang disimpan",
    body: ["[ISI: data yang benar-benar disimpan aplikasi ini, mis. nama, email, username, dan data transaksi.]"],
  },
  {
    title: "Untuk apa data dipakai",
    body: ["[ISI: tujuan pemakaian tiap jenis data, mis. masuk ke akun, mengirim kode verifikasi, membuat laporan.]"],
  },
  {
    title: "Pihak lain yang ikut memproses",
    body: ["[ISI: penyedia yang ikut memproses data, mis. layanan email (SMTP) dan server tempat aplikasi berjalan. Tulis \"tidak ada\" bila memang tidak ada.]"],
  },
  {
    title: "Lama penyimpanan",
    body: ["[ISI: berapa lama data disimpan dan kapan dihapus.]"],
  },
  {
    title: "Hak pengguna",
    body: ["[ISI: cara pengguna meminta salinan, perbaikan, atau penghapusan datanya, dan berapa lama permintaan dijawab.]"],
  },
  {
    title: "Kontak",
    body: ["[ISI: email atau nomor untuk pertanyaan tentang privasi.]"],
  },
];

/** True bila masih ada bagian templat yang belum diganti. */
export function hasPlaceholder(sections: LegalSection[]): boolean {
  return sections.some((s) => s.title.includes(LEGAL_PLACEHOLDER) || s.body.some((p) => p.includes(LEGAL_PLACEHOLDER)));
}

/**
 * Halaman teks hukum (syarat, privasi) yang ditautkan dari kotak centang register.
 * Selama templat belum diisi, peringatan tampil di atas supaya tidak terbit tanpa sengaja.
 */
export function LegalScreen({
  appName,
  title,
  updated,
  sections,
  backHref = "/register",
}: {
  appName: string;
  title: string;
  /** Tanggal berlaku, mis. "1 Januari 2027". */
  updated?: string;
  sections: LegalSection[];
  backHref?: string;
}) {
  const unfinished = hasPlaceholder(sections) || !updated;
  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl bg-canvas px-4 py-8 sm:px-6">
      <p className="text-sm font-bold text-ink-muted">{appName}</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">{title}</h1>
      <p className="mt-1 text-sm text-ink-muted">Berlaku sejak: {updated ?? "[ISI tanggal berlaku]"}</p>
      {unfinished && (
        <p role="note" className="mt-4 rounded-control border-[1.5px] border-dashed border-line-strong bg-warning-soft px-3 py-2 text-sm text-ink">
          <b>Templat belum diisi.</b> Pemilik aplikasi wajib mengganti setiap bagian bertanda [ISI] sebelum
          pendaftaran dibuka untuk umum. Teks ini bukan nasihat hukum.
        </p>
      )}
      <div className="mt-6 space-y-6">
        {sections.map((s) => (
          <section key={s.title}>
            <h2 className="text-base font-bold text-ink">{s.title}</h2>
            {s.body.map((p) => (
              <p key={p} className="mt-2 break-words text-sm text-ink">
                {p}
              </p>
            ))}
          </section>
        ))}
      </div>
      <Link href={backHref} className="mt-8 inline-flex min-h-11 items-center text-sm font-bold text-accent-strong underline-offset-4 hover:underline">
        Kembali
      </Link>
      <BrandFooter className="mt-6" />
    </main>
  );
}
