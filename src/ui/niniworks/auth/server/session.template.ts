/**
 * TEMPLATE. Salin ke `src/lib/session.ts`. Penjaga halaman di server: tanpa sesi, arahkan ke
 * `/login?next=<halaman ini>`; setelah masuk, halaman login kembali ke `safeNext(next)` (hanya
 * alamat di aplikasi sendiri).
 *
 * Pakai di halaman (Next 16 dengan `cacheComponents`: data per permintaan harus di dalam Suspense):
 *
 *   // src/app/laporan/page.tsx
 *   import { Suspense } from "react";
 *   import { Skeleton } from "@/ui/niniworks/states";
 *   import { requireUser } from "@/lib/session";
 *
 *   export default function Page() {
 *     return <Suspense fallback={<Skeleton className="h-40" />}><Laporan /></Suspense>;
 *   }
 *   async function Laporan() {
 *     const user = await requireUser("/laporan");          // alamat halaman ini
 *     return <LaporanScreen role={user.role} />;
 *   }
 *
 * Halaman login (klien), sesudah berhasil masuk:
 *
 *   router.push(safeNext(new URLSearchParams(window.location.search).get("next")));
 *
 * Penjaga halaman hanya merapikan alur. Setiap server action tetap mengecek sesi dan izin sendiri.
 */
import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/nini-auth";
import { safeNext } from "@/ui/niniworks/auth/rules";

export async function getSessionUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.active === false) return null;
  return session.user;
}

/** Pengguna yang masuk, atau pindah ke /login dengan `next` = halaman ini. */
export async function requireUser(path: string) {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(safeNext(path))}`);
  return user;
}
