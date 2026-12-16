"use server";

/**
 * TEMPLATE. Salin ke aplikasi sebagai `src/app/auth-actions.ts` (atau lokasi lain), lalu sesuaikan.
 * Berkas ini bukan bagian situs demo: dikecualikan dari tsc dan eslint repo ini.
 *
 * Urutan pasang (semua templat ada di folder ini; salin lalu buang akhiran .template):
 *   1. `db.template.ts`            -> `src/lib/db.ts`            (klien Drizzle, tanpa server-only)
 *   2. `auth-core.template.ts`     -> `src/lib/auth-core.ts`     (ROLE_RANK, buildAuth; tanpa server-only)
 *   3. `nini-auth.template.ts`     -> `src/lib/nini-auth.ts`     (server-only + nextCookies)
 *   4. `actions.template.ts`       -> `src/app/auth-actions.ts`  (berkas ini)
 *   5. `session.template.ts`       -> `src/lib/session.ts`       (requireUser untuk menjaga halaman)
 *   6. `drizzle.config.template.ts`-> `drizzle.config.ts`        (schema memuat skema auth, out ./drizzle)
 *   7. `seed-admin.template.ts`    -> `scripts/seed-admin.ts`    (admin pertama, lewat tsx)
 *
 * Route handler `src/app/api/auth/[...all]/route.ts`:
 *
 *      import { toNextJsHandler } from "better-auth/next-js";
 *      import { auth } from "@/lib/nini-auth";
import { db } from "@/lib/db";
 *      export const { GET, POST } = toNextJsHandler(auth);
 *
 * Sambungkan ke layar. Berkas "use server" hanya boleh mengekspor fungsi async, jadi adaptornya ada
 * di berkas klien terpisah (`src/lib/auth-client.ts`):
 *
 *      import type { AuthClient } from "@/ui/niniworks/auth/client";
 *      import * as a from "@/app/auth-actions";
 *      export const authClient: AuthClient = {
 *        login: a.login, register: a.register, verifyEmail: a.verifyEmail,
 *        resendVerification: a.resendVerification, requestReset: a.requestReset,
 *        checkResetOtp: a.checkResetOtp, resetPassword: a.resetPassword,
 *        setPasswordByToken: a.setPasswordByToken, changePassword: a.changePassword,
 *      };
 *
 * Halaman yang wajib dibuat aplikasi (kontrak rute; contoh siap salin: src/app/login, lupa-password,
 * buat-password, register di repo niniworks-ui, ganti `demoAuth` dengan `authClient`):
 *   /login, /lupa-password, /buat-password (token dari fragmen `#token=`, bukan query),
 *   /register (hanya bila ALLOW_REGISTER). Link undangan dan reset menunjuk ke `/buat-password#token=...`.
 *
 * Env: APP_URL, BETTER_AUTH_SECRET, DATABASE_URL, PORT, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS,
 * SMTP_FROM_NAME (daftar lengkap: nini-backend/guides/data.md).
 *
 * WAJIB: pasang batas per IP di Nginx atau Cloudflare untuk semua jalur auth dan server action
 * (/login, /lupa-password, /register, /api/auth, DAN setiap POST ber-header Next-Action di halaman
 * mana pun, karena Next menerima action yang dikirim ke halaman lain; templat nini-deploy:
 * `action_zone` di nginx.conf dan aturan `action-per-ip` di cloudflare-rate-limit.md). Pembatas di
 * berkas ini ada di memori dan berkunci pada masukan pengguna; tanpa batas per IP, penyerang bisa
 * memenuhinya dengan isian karangan (lalu `limiter_full` muncul di onEvent dan kunci baru ditahan).
 *
 * Server action adalah endpoint publik: semua argumen dicek ulang di `createFlows`.
 * Peran dan izin tetap dicek di server pada setiap aksi aplikasi, bukan hanya di layar.
 *
 * `createAccount` dan `setActive` di flows.ts TIDAK memeriksa siapa pelakunya. Jangan pernah
 * mengekspornya langsung sebagai server action: pakai pembungkus `inviteUser` dan
 * `setAccountActive` di bawah, yang mengambil pelaku dari sesi (bukan dari kiriman klien).
 */
import { headers } from "next/headers";
import { sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import type { AuthResult } from "@/ui/niniworks/auth/client";
import { createAccount, createFlows, setActive } from "@/ui/niniworks/auth/server/flows";
import { createAdminActions } from "@/ui/niniworks/auth/server/admin-actions";
import type { ManagedUser } from "@/ui/niniworks/auth/permissions";
import { auth } from "@/lib/nini-auth";
import { db } from "@/lib/db";
import { ROLE_RANK } from "@/lib/auth-core";

const flows = createFlows(auth);

export async function login(identifier: string, password: string): Promise<AuthResult> {
  return flows.login(identifier, password, await headers());
}

export async function register(data: { name: string; email: string; password: string }): Promise<AuthResult> {
  return flows.register(data, await headers());
}

export async function verifyEmail(email: string, otp: string): Promise<AuthResult> {
  return flows.verifyEmail(email, otp, await headers());
}

export async function resendVerification(email: string): Promise<AuthResult> {
  return flows.resendVerification(email, await headers());
}

export async function requestReset(identifier: string): Promise<AuthResult> {
  return flows.requestReset(identifier, await headers());
}

export async function checkResetOtp(identifier: string, otp: string): Promise<AuthResult> {
  return flows.checkResetOtp(identifier, otp, await headers());
}

export async function resetPassword(identifier: string, otp: string, password: string): Promise<AuthResult> {
  return flows.resetPassword(identifier, otp, password, await headers());
}

export async function setPasswordByToken(token: string, password: string): Promise<AuthResult> {
  return flows.setPasswordByToken(token, password, await headers());
}

export async function changePassword(current: string, next: string): Promise<AuthResult> {
  return flows.changePassword(current, next, await headers());
}

/** Keluar: hapus sesi di database dan cookie, lalu ke /login. Pakai di menu akun (`<form action={logout}>`). */
export async function logout(): Promise<void> {
  try {
    await auth.api.signOut({ headers: await headers() });
  } catch {
    // sesi sudah tidak ada: tetap ke /login
  }
  redirect("/login");
}

// ---- administrasi akun: pelaku dari sesi, aturan dari permissions.ts ---------------------------

// ROLE_RANK (terendah ke tertinggi) ada di src/lib/auth-core.ts: satu sumber dengan peran akun yang
// mendaftar sendiri (defaultRole = ROLE_RANK[0]).

async function allUsers(): Promise<ManagedUser[]> {
  const c = await auth.$context;
  const rows = (await c.adapter.findMany({ model: "user" })) as { id: string; role?: string; active?: boolean }[];
  return rows.map((u) => ({ id: u.id, role: u.role ?? "", active: u.active !== false }));
}

// Pelaku: hanya id dari sesi; peran dan status dibaca ulang dari database (cache cookie bisa
// tertinggal setelah admin diturunkan). Penjelasan batas penonaktifan bersamaan: admin-actions.ts.
const admin = createAdminActions({
  sessionUserId: async () => (await auth.api.getSession({ headers: await headers() }))?.user.id ?? null,
  loadUsers: allUsers,
  create: (data) => createAccount(auth, data),
  setActive: (id, active) => setActive(auth, id, active),
  roleRank: ROLE_RANK,
  // Kunci antarproses: semua proses/server yang memakai database ini menonaktifkan akun satu per
  // satu, jadi dua admin tidak bisa saling menonaktifkan bersamaan. Kunci lepas saat transaksi
  // selesai. Butuh pool >= 2 koneksi (transaksi memegang satu, Better Auth memakai yang lain).
  lock: (job) =>
    db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('niniworks:admin-status'))`);
      return job();
    }),
});

/** Undang pengguna baru. Hanya admin aktif, dan hanya untuk peran setara atau di bawah perannya. */
export async function inviteUser(data: { name: string; email?: string; username?: string; role: string }) {
  return admin.inviteUser(data);
}

/**
 * Aktifkan atau nonaktifkan akun. Menonaktifkan: tidak untuk diri sendiri dan admin aktif terakhir.
 * Antarproses dijaga kunci advisory Postgres (`lock` di atas); lihat admin-actions.ts.
 */
export async function setAccountActive(userId: string, active: boolean): Promise<void> {
  return admin.setAccountActive(userId, active);
}
