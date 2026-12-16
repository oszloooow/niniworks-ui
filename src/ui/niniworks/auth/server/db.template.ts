/**
 * TEMPLATE. Salin ke `src/lib/db.ts`. Satu klien Drizzle untuk aplikasi, route `/api/health`,
 * Better Auth, dan skrip (seed, migrasi data).
 *
 * Tanpa `import "server-only"` supaya skrip `tsx` bisa memakainya. Tetap hanya server: jangan
 * diimpor dari komponen `"use client"`. Pool baru tersambung saat query pertama, jadi mengimpor
 * berkas ini tidak membuka koneksi.
 *
 * Paket: `pg` dan `drizzle-orm` (ikut dipasang item `auth-server`), `@types/pg` (dev).
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as authSchema from "@/ui/niniworks/auth/server/schema";

// Tabel aplikasi sendiri: tambahkan di sini (mis. `import * as appSchema from "@/db/schema"`) dan
// di `schema` drizzle.config.ts.
export const schema = { ...authSchema };

export const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
export const db = drizzle(pool, { schema });
