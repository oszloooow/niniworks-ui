/**
 * TEMPLATE. Salin ke `src/lib/nini-auth.ts`. Instans auth aplikasi (hanya server). Dipakai route
 * `src/app/api/auth/[...all]/route.ts`, `src/app/auth-actions.ts`, dan komponen server yang
 * menjaga halaman (`getSession`).
 *
 * Skrip `tsx` (seed) JANGAN mengimpor berkas ini: `server-only` dan `better-auth/next-js` hanya bisa
 * dimuat di dalam Next. Skrip memakai `buildAuth()` dari `src/lib/auth-core.ts`.
 */
import "server-only";
import { nextCookies } from "better-auth/next-js";
import { buildAuth } from "@/lib/auth-core";

// nextCookies harus plugin terakhir: membuat cookie sesi di server action.
export const auth = buildAuth([nextCookies()]);
