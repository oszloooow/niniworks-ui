import { expect, test } from "@playwright/test";

// Semua rute demo (setiap page.tsx di src/app). Tambahkan rute baru di sini.
const ROUTES = [
  "/", "/403/", "/buat-password/", "/dashboard/", "/data/", "/form/", "/galat/", "/login/",
  "/laporan/", "/lupa-password/", "/pengaturan/", "/pengguna/", "/perilaku/", "/perilaku/angka/", "/perilaku/inline/",
  "/perilaku/kiosk/", "/perilaku/tanpa-tautan/", "/privasi/", "/profil/", "/register/", "/syarat/", "/riwayat/", "/tokens/",
];

for (const path of ROUTES) {
  test(`tanpa error konsol atau pageerror: ${path}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(300);
    expect(errors).toEqual([]);
  });
}
