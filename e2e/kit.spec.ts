import { expect, test, type Page } from "@playwright/test";

async function open(page: Page, path: string, width = 1280) {
  await page.setViewportSize({ width, height: 800 });
  await page.goto(path);
  // Tunggu hidrasi.
  await expect(page.getByText("Developed by Niniworks").first()).toBeAttached();
}

test("isian tanpa label tidak dipasang ulang saat error pertama muncul", async ({ page }) => {
  await open(page, "/perilaku/kit/");
  const kode = page.getByRole("textbox", { name: "Kode tanpa label" });
  await kode.focus();
  await page.keyboard.type("ax9");
  await expect(page.getByText("Kode tidak boleh memakai x.")).toBeVisible();
  await expect(kode).toHaveValue("ax9");
  await expect(kode).toBeFocused();
  expect(await kode.evaluate((el: HTMLInputElement) => el.validationMessage)).toBe("Kode tidak boleh memakai x.");
});

test("toast bersamaan dengan dialog yang dilepas tidak membuat halaman crash", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page, "/perilaku/kit/");
  await page.getByRole("button", { name: "Tambah cepat" }).click();
  await page.getByRole("button", { name: "Simpan dan tutup" }).click();
  await expect(page.locator("[data-toast]").filter({ hasText: "Tersimpan dari dialog" })).toBeVisible();
  expect(errors).toEqual([]);
});

// Tombol di `userBadge` harus terjangkau di semua bentuk kerangka.
for (const { name, width, collapsed, via } of [
  { name: "HP", width: 320, collapsed: false, via: "Lainnya" },
  { name: "tablet", width: 768, collapsed: false, via: "Akun" },
  { name: "tablet lebar", width: 1023, collapsed: false, via: "Akun" },
  { name: "desktop", width: 1280, collapsed: false, via: null },
  { name: "desktop diciutkan", width: 1280, collapsed: true, via: "Akun" },
]) {
  test(`keluar terjangkau dan tautan logo cukup besar: ${name}`, async ({ page }) => {
    await open(page, "/perilaku/keluar/", width);
    if (collapsed) await page.getByRole("button", { name: "Ciutkan sidebar" }).click();
    if (width >= 768) {
      const logo = page.locator("aside").getByRole("link", { name: "Uji Keluar" });
      // Lebar sidebar beranimasi saat diciutkan.
      await expect.poll(async () => (await logo.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(44);
      expect((await logo.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    if (via) await page.getByRole("button", { name: via, exact: true }).click();
    const keluar = page.getByRole("button", { name: "Keluar", exact: true });
    await expect(keluar).toBeInViewport();
    await keluar.click();
    await expect(page.locator("[data-toast]").filter({ hasText: "Sudah keluar" })).toBeVisible();
  });
}

test("menu akun tanpa ganti password hanya berisi Keluar", async ({ page }) => {
  await open(page, "/perilaku/keluar/", 320);
  await page.getByRole("button", { name: "Menu akun" }).click();
  await expect(page.getByRole("button", { name: "Keluar", exact: true })).toBeInViewport();
  await expect(page.getByRole("button", { name: "Ganti password" })).toHaveCount(0);
});

test.describe("nominal: ketukan pertama memilih semua angka", () => {
  test.use({ hasTouch: true });

  for (const cara of ["klik", "ketuk"] as const) {
    test(`${cara} lalu ketik mengganti nilai, ${cara} kedua menaruh kursor`, async ({ page }) => {
      await open(page, "/form/", 390);
      const nominal = page.getByRole("textbox", { name: "Nominal" });
      const tekan = () => (cara === "klik" ? nominal.click() : nominal.tap());
      await tekan();
      await page.keyboard.type("500");
      await expect(nominal).toHaveValue("500");
      // Sudah fokus: tekanan berikutnya tidak memilih semua lagi.
      await tekan();
      await page.keyboard.type("7");
      await expect(nominal).not.toHaveValue("7");
    });
  }

  test("pindah jendela lalu kembali tidak memilih semua lagi", async ({ page }) => {
    await open(page, "/form/");
    const nominal = page.getByRole("textbox", { name: "Nominal" });
    await nominal.focus();
    await page.keyboard.type("15");
    // Saat jendela ditinggal, browser mengirim blur/focus walau isian tetap elemen aktif.
    await nominal.evaluate((el) => el.dispatchEvent(new FocusEvent("focusout", { bubbles: true })));
    await expect(nominal).toHaveValue("15");
    await nominal.evaluate((el) => el.dispatchEvent(new FocusEvent("focusin", { bubbles: true })));
    await page.keyboard.type("0");
    await expect(nominal).toHaveValue("150");
  });
});
