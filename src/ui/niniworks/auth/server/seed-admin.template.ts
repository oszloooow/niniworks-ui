/**
 * TEMPLATE. Salin ke `scripts/seed-admin.ts`. Membuat admin pertama sekali saja, lalu mencetak link
 * undangan (sekali pakai, 24 jam, token di fragmen `#token=`).
 *
 * Jalankan dari root aplikasi (di server: `<app-dir>/current`, tempat `.env` di-symlink):
 *
 *   FIRST_ADMIN_EMAIL=owner@toko.id npx tsx --env-file=.env scripts/seed-admin.ts
 *
 * - `--env-file=.env` memuat APP_URL, BETTER_AUTH_SECRET, DATABASE_URL, dan SMTP_* (opsi Node yang
 *   diteruskan tsx). Butuh devDependency `tsx` (ikut dipasang item `auth-server`).
 * - Tidak mengimpor `src/lib/nini-auth.ts` (`server-only` tidak bisa dimuat di luar Next); auth
 *   dibuat lewat `buildAuth()` dari `src/lib/auth-core.ts`.
 * - Tanpa top-level await (berkas .ts di proyek CommonJS tidak mendukungnya); semua di `main()`.
 * - `createAccount` tidak memeriksa pelaku: jangan pernah diekspor sebagai server action.
 *
 * Link berisi token: cetak hanya di terminal yang Anda pantau langsung, kirim ke admin lewat kanal
 * pribadi, jangan simpan di log, riwayat shell, atau output CI. Bila SMTP aktif, undangan juga
 * terkirim ke email itu.
 */
import { buildAuth, ROLE_RANK } from "@/lib/auth-core";
import { pool } from "@/lib/db";
import { createAccount } from "@/ui/niniworks/auth/server/flows";

async function main() {
  const email = process.env.FIRST_ADMIN_EMAIL?.trim();
  if (!email) throw new Error("Isi FIRST_ADMIN_EMAIL, mis. FIRST_ADMIN_EMAIL=owner@toko.id");
  const auth = buildAuth();
  const role = ROLE_RANK[ROLE_RANK.length - 1]; // peran tertinggi ("admin")
  const { inviteUrl, emailSent } = await createAccount(auth, { name: "Owner", email, role });
  await auth.nini.idle(); // tunggu email undangan selesai dikirim
  console.log(emailSent ? "Undangan terkirim ke email admin." : "Email belum terkirim; bagikan link ini lewat kanal pribadi:");
  console.log(inviteUrl);
}

main()
  .catch((e: unknown) => {
    // Pesan berlapis (Drizzle membungkus galat driver di `cause`), tanpa isi .env.
    const parts: string[] = [];
    for (let c: unknown = e; c instanceof Error && parts.length < 4; c = c.cause) {
      const code = (c as { code?: unknown }).code;
      parts.push(typeof code === "string" ? `${code}: ${c.message}` : c.message);
    }
    console.error("Seed gagal:", parts.join(" <- ") || String(e));
    process.exitCode = 1;
  })
  .finally(() => pool.end());
