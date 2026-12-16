import { expect, test, type Page } from "@playwright/test";
import { expectCleanLayout } from "./checks";

async function open(page: Page, path: string, width = 1280) {
  await page.setViewportSize({ width, height: 800 });
  await page.goto(path);
  // Tunggu hidrasi.
  await expect(page.getByText("Developed by Niniworks").first()).toBeAttached();
}

test("sidebar berkelompok dengan badge; topbar berjudul halaman", async ({ page }) => {
  await open(page, "/data/");
  const sidebar = page.locator("aside nav");
  await expect(sidebar.getByText("Operasional", { exact: true })).toBeVisible();
  await expect(sidebar.getByRole("link", { name: /Tabel Data\s*3/ })).toBeVisible();
  await expect(page.locator("header").getByText("Tabel Data", { exact: true })).toBeVisible();
});

for (const width of [320, 1280]) {
  test(`lonceng dan menu akun di ${width}px`, async ({ page }) => {
    await open(page, "/data/", width);
    const bell = page.getByRole("button", { name: "Notifikasi, 2 belum dibaca" });
    await bell.click();
    await expect(page.getByText("Stok semen hampir habis")).toBeVisible();
    await expectCleanLayout(page, "notifikasi terbuka");
    await page.keyboard.press("Escape");
    await expect(page.getByText("Stok semen hampir habis")).toBeHidden();

    await page.getByRole("button", { name: "Menu akun" }).click();
    for (const name of ["Profil", "Ganti password", "Keluar"]) {
      await expect(page.getByRole("button", { name, exact: true })).toBeInViewport();
    }
    await expectCleanLayout(page, "akun terbuka");
    await page.getByRole("button", { name: "Keluar", exact: true }).click();
    await expect(page.getByRole("button", { name: "Keluar", exact: true })).toBeHidden();
  });
}

test("konfirmasi menyebut nama data, sekali jalan, tidak bisa ditutup saat berjalan", async ({ page }) => {
  await open(page, "/tokens/");
  await page.getByRole("button", { name: "Hapus Data" }).click();
  const dialog = page.getByRole("dialog", { name: "Hapus barang?" });
  await expect(dialog.getByText("Semen Portland 50 kg")).toBeVisible();
  await expectCleanLayout(page, "konfirmasi");
  const confirm = dialog.getByRole("button", { name: "Ya, Hapus" });
  // Lewat papan ketik (Safari tidak memfokus tombol yang diklik): Enter dua kali tetap sekali jalan.
  await confirm.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(confirm).toBeDisabled();
  // Tombol yang sedang memuat tetap memegang fokus (tidak jatuh ke body, keluar dari dialog).
  await expect(confirm).toBeFocused();
  await expect(dialog.getByRole("button", { name: "Batal" })).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Tutup" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  // Percobaan pertama gagal: dialog tetap terbuka dengan pesan.
  await expect(dialog.getByRole("alert")).toContainText("Coba lagi");
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Dihapus 1 kali")).toBeVisible();
});

test("menu ber-badge tetap bernama label lalu angka: rail, diciutkan, bottom bar", async ({ page }) => {
  const name = { name: "Tabel Data 3", exact: true };
  await open(page, "/data/", 768);
  await expect(page.locator("aside nav").getByRole("link", name)).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole("button", { name: "Ciutkan sidebar" }).click();
  await expect(page.locator("aside nav").getByRole("link", name)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("navigation", { name: "Navigasi bawah" }).getByRole("link", name)).toBeVisible();
});

test("konfirmasi yang ditutup paksa saat berjalan terbuka lagi", async ({ page }) => {
  await open(page, "/tokens/");
  await page.getByRole("button", { name: "Hapus Data" }).click();
  const dialog = page.getByRole("dialog", { name: "Hapus barang?" });
  await expect(dialog).toHaveAccessibleDescription("Semen Portland 50 kg");
  await dialog.getByRole("button", { name: "Ya, Hapus" }).click();
  // Sama dengan tombol Back Android atau dialog.close(): browser menutup tanpa bertanya.
  await page.locator("dialog[open]").evaluate((node: HTMLDialogElement) => node.close());
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Ya, Hapus" })).toBeDisabled();
  await expect(dialog.getByRole("alert")).toContainText("Koneksi ke server terputus");
  // Sesudah selesai, menutup paksa benar-benar menutup dan bisa dibuka lagi.
  await page.locator("dialog[open]").evaluate((node: HTMLDialogElement) => node.close());
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Hapus Data" }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("alert")).toBeHidden();
});

test("panel menu tersembunyi walau browser tidak mendukung popover", async ({ page }) => {
  await open(page, "/data/");
  const panel = page.locator("header [popover]").first();
  await panel.evaluate((node) => {
    node.id = "uji-panel";
    node.removeAttribute("popover");
  });
  await expect(page.locator("#uji-panel")).toBeHidden();
});

test("daftar gagal bisa dicoba lagi", async ({ page }) => {
  await open(page, "/tokens/");
  await expect(page.getByText("Gagal memuat data")).toBeVisible();
  await page.getByRole("button", { name: "Coba lagi" }).click();
  await expect(page.getByText("Gagal memuat data")).toBeHidden();
});
