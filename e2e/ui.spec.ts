import { expect, test } from "@playwright/test";
import { expectCleanLayout, VIEWPORTS } from "./checks";

const PAGES = ["/", "/data/", "/form/", "/login/", "/register/", "/lupa-password/", "/buat-password/", "/tokens/", "/pengguna/", "/profil/", "/pengaturan/", "/riwayat/", "/dashboard/", "/laporan/", "/403/", "/galat/"];

for (const path of PAGES) {
  test(`layout ${path} di semua ukuran`, async ({ page }) => {
    await page.goto(path);
    for (const [width, height] of VIEWPORTS) {
      await page.setViewportSize({ width, height });
      await expectCleanLayout(page, `${width}x${height}`);
    }
  });

  test(`tampilan ${path} tidak berubah`, async ({ page }) => {
    // Jam dibekukan supaya tanggal di layar tidak membuat screenshot berubah tiap hari.
    await page.clock.setFixedTime(new Date("2026-12-15T09:00:00+07:00"));
    for (const [width, height] of [[390, 844], [1024, 768], [1280, 800]]) {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      await expect(page).toHaveScreenshot(`${path.replaceAll("/", "") || "beranda"}-${width}.png`, { fullPage: true });
    }
  });
}
