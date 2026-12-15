# Niniworks UI: kontrak pemasangan

Berkas ini ikut terpasang di `src/ui/niniworks/README.md`. Baca sebelum memakai komponen.

## Pasang

1. `npx shadcn@latest add https://template.niniworks.com/r/niniworks-all.json` (atau item satuan: `niniworks-base`, `form-kit`, `feedback`, `app-shell`, `data-table`, `auth`, `pages`, `chart`, `report`, `email`, `auth-server`).
2. `src/app/globals.css`: tambahkan `@import "../ui/niniworks/tokens.css";` setelah `@import "tailwindcss";`. Untuk cetak laporan, impor juga `../ui/niniworks/report/print.css`.
3. `src/app/layout.tsx`: pasang `jakarta.variable` (dari `@/ui/niniworks/fonts`) pada `<html>`, dan bungkus isi dengan `ToastProvider`.
4. Ikon tab, ikon Apple, dan gambar pratinjau (`/icon.png`, `/apple-icon.png`, `/brand/og-image.png`) ikut terpasang sebagai rute di `src/app/icon.png/route.ts`, `src/app/apple-icon.png/route.ts`, `src/app/brand/og-image.png/route.ts`, serta logo `/brand/niniworks-logo*.png` (dipakai `BrandFooter` dan `AppShell`) di `src/app/brand/` (registry hanya membawa teks, jadi PNG dikirim sebagai base64 di `brand/assets.ts`). Pakai `ninimetadata()` dari `identity.ts` pada `metadata`. Kalau aplikasi sudah punya `icon.png` sendiri di `src/app`, atau berkas logo di `public/brand/` dengan nama yang sama (`niniworks-logo*.png`, `og-image.png`), hapus rute bawaan yang bentrok: berkas dan rute pada URL yang sama membuat build gagal atau saling menimpa.
5. Berkas `auth/server/actions.template.ts` adalah contoh, bukan kode jadi: salin ke `src/app/auth-actions.ts` lalu sesuaikan. Karena mengimpor `@/lib/nini-auth` yang belum ada, tambahkan `"**/*.template.ts"` ke `exclude` di `tsconfig.json` (atau hapus berkas contoh setelah disalin), kalau tidak `tsc` gagal.

## Kontrak perilaku

- **Next 16 (`cacheComponents` aktif di app baru):** komponen klien tidak boleh memanggil `new Date()` saat render (prerender gagal dan tanggal membeku saat build). `periodRange(period, now)` di `report/excel.ts` menerima `now`: ambil tanggal sesudah mount (`useEffect`), seperti halaman demo laporan.
- **Overlay (Modal, Drawer, FormOverlay):** pindah halaman setelah simpan lakukan di dalam `onClose`, bukan di `onSubmit`. `onSubmit` berjalan sebelum riwayat panel dilepas; pindah halaman di sana bertabrakan dengan entri riwayat overlay. `onClose` dipanggil sesudah berhasil simpan, setelah riwayat dilepas.
- **`backCloses`:** tombol Kembali menutup overlay. Defaultnya hanya aktif untuk profil `kiosk`; profil lain harus menyalakannya sendiri lewat `backCloses`.
- **`Badge`:** prop `dot` defaultnya `true` (titik warna di depan teks). Matikan dengan `dot={false}`.
- **Gaya `pro` / `fun`:** konsumen wajib memasang atribut `data-gaya` pada `<html>` (lihat `readGaya` di `gaya.ts`). Tanpa atribut itu token gaya tidak berlaku.
- **Izin di layar bukan keamanan:** menyembunyikan tombol atau menu (`can`, `visibleNav`, `UsersScreen`) hanya merapikan tampilan. Setiap server action dan route handler wajib mengecek izin lagi di server (`assertCanDeactivate`, `assertCanAssignRole`, `createAdminActions`). Jangan mengekspor `createAccount` dan `setActive` langsung sebagai server action.
- **Auth server:** `auth-server` ikut memasang `auth`, `niniworks-base`, dan `form-kit` (berbagi tipe `AuthClient`, aturan, dan `permissions.ts`), tetapi tidak halaman, grafik, atau laporan. pembatas percobaan bawaan hanya ada di memori. WAJIB pasang batas per IP di Nginx atau Cloudflare untuk semua jalur auth (`/login`, `/register`, `/lupa-password`, `/api/auth`, dan server action).
- **`BETTER_AUTH_SECRET`:** mengganti nilainya membatalkan semua OTP yang masih tertunda (kode disimpan ter-hash dengan rahasia ini); pengguna harus meminta kode baru. Pakai nilai acak 32+ karakter dan hanya di `.env`.
- **Berkas server-only:** `email/send.ts` (nodemailer) dan semua berkas di `auth/server/` tidak boleh diimpor dari komponen klien (`"use client"`). Impor hanya dari server action, route handler, atau komponen server.
- **Bahasa dan ukuran:** semua teks Bahasa Indonesia, kontrol setinggi 44px, tanpa scroll horizontal di 320 sampai 2560px.
