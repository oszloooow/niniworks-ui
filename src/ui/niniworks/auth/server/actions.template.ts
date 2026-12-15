"use server";

/**
 * TEMPLATE. Salin ke aplikasi sebagai `src/app/auth-actions.ts` (atau lokasi lain), lalu sesuaikan.
 * Berkas ini bukan bagian situs demo: dikecualikan dari tsc dan eslint repo ini.
 *
 * 1. Buat `src/lib/auth.ts` (hanya server):
 *
 *      import "server-only";
 *      import { nextCookies } from "better-auth/next-js";
 *      import { drizzleAdapter } from "better-auth/adapters/drizzle";
 *      import { db } from "./db";
 *      import * as schema from "@/ui/niniworks/auth/server/schema";
 *      import { createNiniAuth } from "@/ui/niniworks/auth/server/auth";
 *      import { createMailer } from "@/ui/niniworks/email/send";
 *
 *      export const auth = createNiniAuth({
 *        database: drizzleAdapter(db, { provider: "pg", schema }),
 *        secret: process.env.BETTER_AUTH_SECRET!,   // 32+ karakter acak, hanya di .env
 *        baseURL: process.env.APP_URL!,             // mis. https://toko.niniworks.com
 *        appName: "Nama Aplikasi",
 *        mailer: createMailer(),
 *        onEvent: (e) => console.info("[auth]", e.type, e.userId ?? ""),  // tanpa kode/password/token
 *        plugins: [nextCookies()],                  // harus terakhir; membuat cookie sesi di server action
 *      });
 *
 * 2. Pasang route handler `src/app/api/auth/[...all]/route.ts`:
 *
 *      import { toNextJsHandler } from "better-auth/next-js";
 *      import { auth } from "@/lib/auth";
 *      export const { GET, POST } = toNextJsHandler(auth);
 *
 * 3. Sambungkan ke layar. Berkas "use server" hanya boleh mengekspor fungsi async, jadi
 *    adaptornya ada di berkas klien terpisah (`src/lib/auth-client.ts`):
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
 * WAJIB: pasang batas per IP di Nginx atau Cloudflare untuk semua jalur auth dan server action
 * (mis. rate limiting rule per IP pada /login, /lupa-password, /register, /api/auth). Pembatas di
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
import type { AuthResult } from "@/ui/niniworks/auth/client";
import { createAccount, createFlows, setActive } from "@/ui/niniworks/auth/server/flows";
import { assertCanAssignRole, assertCanDeactivate, type ManagedUser } from "@/ui/niniworks/pages/permissions";
import { auth } from "@/lib/auth";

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

// ---- administrasi akun: pelaku dari sesi, aturan dari permissions.ts ---------------------------

/** Peringkat peran aplikasi, terendah ke tertinggi. Sesuaikan; peran "admin" harus yang tertinggi. */
const ROLE_RANK = ["kasir", "admin"] as const;

async function actingAdmin() {
  const session = await auth.api.getSession({ headers: await headers() });
  const user = session?.user as { id: string; role?: string; active?: boolean } | undefined;
  if (!user || user.active === false) throw new Error("Sesi berakhir. Masuk lagi.");
  return { id: user.id, role: user.role ?? "" };
}

async function allUsers(): Promise<ManagedUser[]> {
  const c = await auth.$context;
  const rows = (await c.adapter.findMany({ model: "user" })) as { id: string; role?: string; active?: boolean }[];
  return rows.map((u) => ({ id: u.id, role: u.role ?? "", active: u.active !== false }));
}

/** Undang pengguna baru. Hanya admin aktif, dan hanya untuk peran setara atau di bawah perannya. */
export async function inviteUser(data: { name: string; email?: string; username?: string; role: string }) {
  const actor = await actingAdmin();
  if (actor.role !== "admin") throw new Error("Hanya admin aktif yang bisa mengundang pengguna.");
  assertCanAssignRole(ROLE_RANK, actor.role, data.role);
  const { inviteUrl } = await createAccount(auth, data);
  return { inviteUrl };
}

/** Aktifkan atau nonaktifkan akun. Menonaktifkan: tidak untuk diri sendiri dan admin aktif terakhir. */
export async function setAccountActive(userId: string, active: boolean): Promise<void> {
  const actor = await actingAdmin();
  if (actor.role !== "admin") throw new Error("Hanya admin aktif yang bisa mengubah status akun.");
  if (!active) assertCanDeactivate(await allUsers(), actor.id, userId);
  await setActive(auth, userId, active);
}
