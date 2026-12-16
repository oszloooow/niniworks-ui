/**
 * TEMPLATE. Salin ke `src/lib/auth-core.ts`. Pembuat instans Better Auth yang dipakai bersama oleh
 * aplikasi (`src/lib/nini-auth.ts`) dan skrip seed (`scripts/seed-admin.ts`).
 *
 * Sengaja TANPA `import "server-only"` dan tanpa impor `next/*`: skrip yang dijalankan `tsx` tidak
 * bisa memuat keduanya. Tetap hanya server: jangan diimpor dari komponen `"use client"`.
 *
 * Env yang dibaca (daftar lengkap: nini-backend/guides/data.md): APP_URL, BETTER_AUTH_SECRET,
 * DATABASE_URL (lewat db.ts), SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM_NAME (lewat createMailer).
 */
import type { BetterAuthPlugin } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createNiniAuth } from "@/ui/niniworks/auth/server/auth";
import * as schema from "@/ui/niniworks/auth/server/schema";
import { createMailer } from "@/ui/niniworks/email/send";
import { db } from "@/lib/db";

/**
 * Peringkat peran aplikasi, terendah ke tertinggi. Sesuaikan; "admin" harus yang tertinggi.
 * Satu sumber untuk server action admin (auth-actions.ts) dan peran akun yang mendaftar sendiri.
 */
export const ROLE_RANK = ["kasir", "admin"] as const;
export type Role = (typeof ROLE_RANK)[number];

/** Register publik. Bawaan mati: akun dibuat admin lewat undangan. */
export const ALLOW_REGISTER = false;

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} belum diisi di .env`);
  return v;
}

export function buildAuth(plugins: BetterAuthPlugin[] = []) {
  return createNiniAuth({
    database: drizzleAdapter(db, { provider: "pg", schema }),
    secret: need("BETTER_AUTH_SECRET"), // 32+ karakter acak, hanya di .env
    baseURL: need("APP_URL"), // mis. https://toko.niniworks.com, tanpa garis miring di akhir
    appName: "Nama Aplikasi",
    mailer: createMailer(),
    allowRegister: ALLOW_REGISTER,
    // Akun yang mendaftar sendiri mendapat peran terendah (harus ada di ROLE_RANK).
    defaultRole: ROLE_RANK[0],
    onEvent: (e) => console.info("[auth]", e.type, e.userId ?? ""), // tanpa kode/password/token
    plugins,
  });
}
