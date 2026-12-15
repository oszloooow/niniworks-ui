import { expect, test, type Page } from "@playwright/test";
import { expectCleanLayout } from "./checks";

async function open(page: Page, path: string, width = 1280) {
  await page.setViewportSize({ width, height: 800 });
  await page.goto(path);
  await expect(page.getByText("Developed by Niniworks").first()).toBeAttached();
}

test("pengguna: undang lewat form, link undangan tampil, toast berhasil", async ({ page }) => {
  await open(page, "/pengguna/");
  await expect(page.getByRole("heading", { name: "Pengguna dan Peran" })).toBeVisible();
  await expect(page.getByRole("table", { name: "Daftar pengguna" })).toBeVisible();
  await page.getByRole("button", { name: "Undang pengguna" }).click();
  const form = page.getByRole("dialog", { name: "Undang pengguna" });
  await form.getByLabel("Nama").fill("Dewi Lestari");
  await form.getByLabel("Email").fill("dewi@toko.id");
  await form.getByLabel("Peran").selectOption("kasir");
  await expectCleanLayout(page, "form undang");
  await form.getByRole("button", { name: "Simpan" }).click();
  await expect(form).toBeHidden();
  await expect(page.getByRole("paragraph").filter({ hasText: "Undangan dibuat" })).toBeVisible();
  // Email belum terkirim di demo: tidak boleh ada klaim "dikirim"; link tampil untuk disalin.
  await expect(page.getByText("dikirim ke dewi@toko.id")).toHaveCount(0);
  const link = page.getByRole("dialog", { name: "Link undangan" });
  await expect(link.getByText("/buat-password#token=")).toBeVisible();
  await link.getByRole("button", { name: "Selesai" }).click();
  await expect(page.getByRole("cell", { name: "Dewi Lestari", exact: true })).toBeVisible();
});

test("pengguna: nonaktifkan minta konfirmasi bernama; diri sendiri dan admin terakhir tidak bisa", async ({ page }) => {
  await open(page, "/pengguna/");
  const own = page.getByRole("row", { name: /Owner Demo/ });
  await expect(own.getByRole("button", { name: /Nonaktifkan/ })).toHaveCount(0);

  await page.getByRole("row", { name: /Budi Santoso/ }).getByRole("button", { name: "Nonaktifkan Budi Santoso" }).click();
  const dialog = page.getByRole("dialog", { name: "Nonaktifkan akun?" });
  await expect(dialog.getByText("Budi Santoso")).toBeVisible();
  await expectCleanLayout(page, "konfirmasi nonaktif");
  await dialog.getByRole("button", { name: "Nonaktifkan" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("row", { name: /Budi Santoso/ }).getByText("Nonaktif")).toBeVisible();
  await expect(page.getByRole("row", { name: /Budi Santoso/ }).getByRole("button", { name: "Aktifkan Budi Santoso" })).toBeVisible();
});

test("pengguna: pilihan peran dibatasi sesuai peringkat peran pelaku", async ({ page }) => {
  await open(page, "/pengguna/");
  await page.getByRole("button", { name: "Undang pengguna" }).click();
  const options = page.getByRole("dialog", { name: "Undang pengguna" }).getByLabel("Peran").locator("option");
  await expect(options).toHaveText(["Kasir", "Admin"]);
});

test("pengguna: akun sendiri dan admin aktif terakhir diberi keterangan, bukan sel kosong", async ({ page }) => {
  await open(page, "/pengguna/");
  await expect(page.getByRole("row", { name: /Owner Demo/ }).getByText("Akun Anda", { exact: true })).toBeVisible();

  await open(page, "/pengguna/?skenario=admin-tunggal");
  const own = page.getByRole("row", { name: /Owner Demo/ });
  await expect(own.getByText("Akun Anda (admin aktif terakhir)")).toBeVisible();
  await expect(own.getByRole("button")).toHaveCount(0);
  await expect(page.getByRole("row", { name: /Sari Wulandari/ }).getByRole("button", { name: "Aktifkan Sari Wulandari" })).toBeVisible();
});

test("pengguna: peran tanpa izin tidak melihat tombol kelola (hanya tampilan; server yang menegakkan)", async ({ page }) => {
  await open(page, "/pengguna/?peran=kasir");
  await expect(page.getByRole("button", { name: "Undang pengguna" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Nonaktifkan/ })).toHaveCount(0);
  // Kolom Aksi disembunyikan seluruhnya untuk yang tidak berhak mengelola.
  await expect(page.getByRole("columnheader", { name: "Aksi" })).toHaveCount(0);
});

test("profil: ubah nama dan ganti password", async ({ page }) => {
  await open(page, "/profil/");
  const nama = page.getByLabel("Nama", { exact: true });
  await nama.fill("Owner Baru");
  await page.getByRole("button", { name: "Simpan" }).first().click();
  await expect(page.getByRole("paragraph").filter({ hasText: "Profil disimpan" })).toBeVisible();
  await expect(page.getByLabel("Password lama")).toBeVisible();
  await expectCleanLayout(page, "profil");
});

test("pengaturan usaha: nama, alamat, logo; simpan sekali jalan", async ({ page }) => {
  await open(page, "/pengaturan/");
  await page.getByLabel("Nama usaha").fill("Toko Maju");
  await page.getByLabel("Alamat").fill("Jl. Melati 5, Bandung");
  await page.getByLabel("Logo").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: Buffer.from("x") });
  const simpan = page.getByRole("button", { name: "Simpan" });
  await simpan.dblclick();
  await expect(page.getByText("Pengaturan disimpan")).toHaveCount(1);
  expect(await page.evaluate(() => (window as unknown as { __saves?: number }).__saves)).toBe(1);
});

test("pengaturan usaha: nama kosong ditolak dengan pesan di bawah field", async ({ page }) => {
  await open(page, "/pengaturan/");
  await page.getByLabel("Nama usaha").fill("");
  await page.getByRole("button", { name: "Simpan" }).click();
  await expect(page.getByText("Isi nama usaha.")).toBeVisible();
});

test("riwayat aktivitas: daftar, memuat, gagal dengan Coba lagi", async ({ page }) => {
  await open(page, "/riwayat/");
  await expect(page.getByRole("heading", { name: "Riwayat Aktivitas" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Mengundang pengguna" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Simulasi gagal" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Gagal" })).toContainText("Gagal memuat");
  await page.getByRole("button", { name: "Coba lagi" }).click();
  await expect(page.getByRole("cell", { name: "Mengundang pengguna" }).first()).toBeVisible();
});

test("403, 404, dan error punya jalan keluar", async ({ page }) => {
  await open(page, "/403/");
  await expect(page.getByRole("heading", { level: 1, name: "Anda tidak punya akses" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Kembali ke beranda" })).toBeVisible();

  await page.goto("/halaman-yang-tidak-ada/");
  await expect(page.getByRole("heading", { level: 1, name: "Halaman tidak ditemukan" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Kembali ke beranda" })).toBeVisible();

  await page.goto("/galat/");
  await expect(page.getByRole("heading", { level: 1, name: "Terjadi kesalahan" })).toBeVisible();
  await page.getByRole("button", { name: "Coba lagi" }).click();
  await expect(page.getByRole("paragraph").filter({ hasText: "Dicoba lagi" })).toBeVisible();
});
