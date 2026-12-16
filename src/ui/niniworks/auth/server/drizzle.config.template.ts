/**
 * TEMPLATE. Salin ke `drizzle.config.ts` di root aplikasi. Skrip di package.json:
 *
 *   "db:generate": "drizzle-kit generate",
 *   "db:migrate": "drizzle-kit migrate"
 *
 * - `schema` WAJIB memuat skema auth (`src/ui/niniworks/auth/server/schema.ts`); tanpa itu tabel
 *   user, session, account, dan verification tidak pernah dibuat. Tambahkan skema aplikasi di daftar.
 * - `out` = folder migrasi yang di-commit (`drizzle/*.sql`). deploy.sh memeriksa migrasi baru di sini.
 * - DATABASE_URL: deploy.sh mengisinya dari shared/.env; lokal dibaca dari `.env` di bawah ini.
 */
import { defineConfig } from "drizzle-kit";

if (!process.env.DATABASE_URL) {
  try {
    process.loadEnvFile(".env");
  } catch {
    // tidak ada .env: DATABASE_URL harus datang dari lingkungan
  }
}

export default defineConfig({
  dialect: "postgresql",
  schema: [
    "./src/ui/niniworks/auth/server/schema.ts",
    // "./src/db/schema.ts",  // tabel aplikasi
  ],
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  strict: true,
  verbose: true,
});
