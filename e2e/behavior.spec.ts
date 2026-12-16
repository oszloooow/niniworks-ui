import { expect, test, type Page } from "@playwright/test";
import { expectCleanLayout } from "./checks";

async function open(page: Page, path: string, width = 1280) {
  await page.setViewportSize({ width, height: 800 });
  await page.goto(path);
  await expect(page.getByText("Developed by Niniworks").first()).toBeAttached();
}

const discard = (page: Page) => page.getByRole("alertdialog", { name: "Buang perubahan?" });

test("form yang diubah minta konfirmasi saat Esc, klik luar, tombol Tutup, dan Back", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Tambah pengguna" }).click();
  const form = page.getByRole("dialog", { name: "Tambah pengguna" });
  await form.getByLabel("Nama").fill("Budi");

  await page.keyboard.press("Escape");
  await expect(discard(page)).toBeVisible();
  await discard(page).getByRole("button", { name: "Lanjut mengisi" }).click();
  await expect(discard(page)).toBeHidden();
  await expect(form.getByLabel("Nama")).toHaveValue("Budi");

  // Klik di luar dialog (pada latar gelap).
  await page.mouse.click(4, 4);
  await expect(discard(page)).toBeVisible();
  await discard(page).getByRole("button", { name: "Lanjut mengisi" }).click();

  await form.getByRole("button", { name: "Tutup" }).click();
  await expect(discard(page)).toBeVisible();
  await discard(page).getByRole("button", { name: "Lanjut mengisi" }).click();

  const url = page.url();
  await page.goBack();
  await expect(discard(page)).toBeVisible();
  expect(page.url()).toBe(url);
  await expect(form.getByLabel("Nama")).toHaveValue("Budi");
  await expectCleanLayout(page, "konfirmasi buang");

  await discard(page).getByRole("button", { name: "Buang" }).click();
  await expect(form).toBeHidden();
  expect(page.url()).toBe(url);
});

test("form yang belum diubah langsung tertutup, termasuk dengan Back", async ({ page }) => {
  await open(page, "/perilaku/");
  const form = page.getByRole("dialog", { name: "Tambah pengguna" });
  await page.getByRole("button", { name: "Tambah pengguna" }).click();
  await page.keyboard.press("Escape");
  await expect(form).toBeHidden();
  await expect(discard(page)).toBeHidden();

  await page.getByRole("button", { name: "Tambah pengguna" }).click();
  await expect(form).toBeVisible();
  await page.goBack();
  await expect(form).toBeHidden();
  expect(new URL(page.url()).pathname).toBe("/perilaku/");
});

test("simpan sekali jalan; gagal menahan form dengan pesan; berhasil menutup dan memberi toast", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Tambah pengguna" }).click();
  const form = page.getByRole("dialog", { name: "Tambah pengguna" });
  await form.getByLabel("Nama").fill("gagal");
  await form.getByRole("button", { name: "Simpan" }).dblclick();
  await expect(form.getByRole("alert")).toContainText("Gagal menyimpan");
  await expect(form).toBeVisible();
  await expect(page.getByTestId("hitungan-simpan")).toHaveText("1");

  await form.getByLabel("Nama").fill("Budi");
  await form.getByRole("button", { name: "Simpan" }).click();
  await expect(form).toBeHidden();
  await expect(page.locator("[data-toast]").filter({ hasText: "Pengguna disimpan" })).toBeVisible();
});

test("panel samping juga minta konfirmasi bila diubah", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Ubah pengguna" }).click();
  const panel = page.getByRole("dialog", { name: "Ubah pengguna" });
  await panel.getByLabel("Nama").fill("Sari");
  await page.keyboard.press("Escape");
  await expect(discard(page)).toBeVisible();
  await page.waitForTimeout(400); // animasi geser selesai
  await expectCleanLayout(page, "panel samping");
});

test("toast gagal tetap ada, bisa ditutup; toast berhasil hilang sendiri", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Toast gagal" }).click();
  await page.getByRole("button", { name: "Toast berhasil" }).click();
  const gagal = page.locator("[data-toast]").filter({ hasText: "Gagal menyimpan transaksi" });
  const berhasil = page.locator("[data-toast]").filter({ hasText: "Transaksi disimpan" });
  await expect(gagal).toBeVisible();
  await expect(berhasil).toBeVisible();
  await page.waitForTimeout(5000);
  await expect(berhasil).toBeHidden();
  await expect(gagal).toBeVisible();
  await gagal.getByRole("button", { name: "Tutup" }).click();
  await expect(gagal).toBeHidden();
});

test("toast di kanan atas di desktop dan di atas di HP", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Toast gagal" }).click();
  const t = page.locator("[data-toast]").filter({ hasText: "Gagal menyimpan transaksi" });
  const box = (await t.boundingBox())!;
  expect(box.y).toBeLessThan(100);
  expect(box.x + box.width).toBeGreaterThan(1280 - 40);
  await expectCleanLayout(page, "toast desktop");
  await page.setViewportSize({ width: 360, height: 740 });
  const m = (await t.boundingBox())!;
  expect(m.y).toBeLessThan(100);
  expect(m.x).toBeGreaterThanOrEqual(0);
  expect(m.x + m.width).toBeLessThanOrEqual(360);
  await expectCleanLayout(page, "toast HP");
});

test("toast terlihat dan bisa diklik di atas modal yang terbuka", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Tambah pengguna" }).click();
  const form = page.getByRole("dialog", { name: "Tambah pengguna" });
  await form.getByRole("button", { name: "Tampilkan toast" }).click();
  const t = page.locator("[data-toast]").filter({ hasText: "Dari dalam form" });
  await expect(t).toBeVisible();
  const top = await t.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  });
  expect(top).toBe(true);
  await t.getByRole("button", { name: "Tutup" }).click();
  await expect(t).toBeHidden();
  await expect(form).toBeVisible();

  // Toast yang sudah ada sebelum modal dibuka juga tetap di atas.
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Toast gagal" }).click();
  await page.getByRole("button", { name: "Tambah pengguna" }).click();
  const g = page.locator("[data-toast]").filter({ hasText: "Gagal menyimpan transaksi" });
  await g.getByRole("button", { name: "Tutup" }).click();
  await expect(g).toBeHidden();
});

test("maksimal 3 toast sekaligus", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Empat toast" }).click();
  await expect(page.locator("[data-toast]")).toHaveCount(3);
  await expect(page.locator("[data-toast]").filter({ hasText: "Toast 1" })).toHaveCount(0);
  await expect(page.locator("[data-toast]").filter({ hasText: "Toast 4" })).toBeVisible();
});

test("hapus yang bisa dipulihkan menawarkan Urungkan", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Hapus dan urungkan" }).click();
  await page.getByRole("button", { name: "Urungkan", exact: true }).click();
  await expect(page.locator("[data-toast]").filter({ hasText: "Pengguna dipulihkan" })).toBeVisible();
});

test("refresh mempertahankan cari, urutan, filter, dan halaman", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByLabel("Status").selectOption("Lunas");
  await page.getByPlaceholder("Cari").fill("INV");
  await page.getByRole("button", { name: "Total" }).first().click();
  await page.getByRole("button", { name: "Halaman berikutnya" }).click();
  await expect.poll(() => new URL(page.url()).search).toContain("f.status=Lunas");
  const search = new URL(page.url()).search;
  expect(search).toContain("q=INV");
  expect(search).toContain("sort=total");
  expect(search).toContain("page=2");

  await page.reload();
  await expect(page.getByLabel("Status")).toHaveValue("Lunas");
  await expect(page.getByPlaceholder("Cari")).toHaveValue("INV");
  await expect(page.getByRole("navigation", { name: "Navigasi halaman" }).getByRole("button", { name: "2", exact: true })).toHaveAttribute("aria-current", "page");
  expect(new URL(page.url()).search).toBe(search);
});

test("tabel punya keadaan memuat dan gagal yang bisa dicoba lagi", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Simulasi memuat" }).click();
  await expect(page.getByRole("status", { name: "Memuat data" })).toBeVisible();
  await page.getByRole("button", { name: "Simulasi gagal" }).click();
  await expect(page.getByText("Gagal memuat data")).toBeVisible();
  await page.getByRole("button", { name: "Coba lagi" }).click();
  await expect(page.getByText("Gagal memuat data")).toBeHidden();
  await expect(page.getByText("INV-2026-0101").first()).toBeAttached();
});

test("breadcrumb: item terakhir bukan link; di HP jadi tombol kembali", async ({ page }) => {
  await open(page, "/perilaku/");
  const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
  await expect(crumbs.getByRole("link", { name: "Beranda" })).toBeVisible();
  const last = crumbs.getByText("Perilaku layar", { exact: true });
  await expect(last).toHaveAttribute("aria-current", "page");
  await expect(crumbs.getByRole("link", { name: "Perilaku layar" })).toHaveCount(0);

  await page.setViewportSize({ width: 360, height: 740 });
  await expect(crumbs).toBeHidden();
  const back = page.getByRole("link", { name: "Kembali ke Beranda" });
  await expect(back).toBeVisible();
  await expectCleanLayout(page, "breadcrumb HP");
});

test("profil kiosk: tanpa breadcrumb, Back menutup panel", async ({ page }) => {
  await open(page, "/perilaku/kiosk/");
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /^Kembali ke/ })).toHaveCount(0);
  const url = page.url();
  await page.getByRole("button", { name: "Buka panel" }).click();
  const panel = page.getByRole("dialog", { name: "Panel pesanan" });
  await expect(panel).toBeVisible();
  await page.goBack();
  await expect(panel).toBeHidden();
  expect(page.url()).toBe(url);

  // Tutup lewat tombol tidak meninggalkan entri riwayat berlebih.
  await page.getByRole("button", { name: "Buka panel" }).click();
  await panel.getByRole("button", { name: "Tutup" }).click();
  await expect(panel).toBeHidden();
  expect(page.url()).toBe(url);
});

test("toast tetap muncul setelah modal terbuka dilepas dari DOM (I3)", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Tambah pengguna" }).click();
  await page.getByRole("dialog", { name: "Tambah pengguna" }).getByRole("button", { name: "Lepas form" }).click();
  await page.getByRole("button", { name: "Toast gagal" }).click();
  const t = page.locator("[data-toast]").filter({ hasText: "Gagal menyimpan transaksi" });
  await expect(t).toBeVisible();
  await t.getByRole("button", { name: "Tutup" }).click();
  await expect(t).toBeHidden();
});

test("form kotor yang ditutup paksa muncul lagi dengan konfirmasi (I4)", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Tambah pengguna" }).click();
  const form = page.getByRole("dialog", { name: "Tambah pengguna" });
  await form.getByLabel("Nama").fill("Budi");
  await page.locator("dialog[open]").evaluate((n: HTMLDialogElement) => n.close());
  await expect(form).toBeVisible();
  await expect(discard(page)).toBeVisible();
  await expect(form.getByLabel("Nama")).toHaveValue("Budi");
});

test("konfirmasi buang bisa dijangkau keyboard (I5)", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Tambah pengguna" }).click();
  const form = page.getByRole("dialog", { name: "Tambah pengguna" });
  await form.getByLabel("Nama").fill("Budi");
  await page.keyboard.press("Escape");
  await expect(discard(page)).toBeVisible();
  await expect(discard(page).getByRole("button", { name: "Lanjut mengisi" })).toBeFocused();
  await expect(discard(page)).toHaveAccessibleDescription(/belum disimpan/);
  expect(await form.getByLabel("Nama").evaluate((el) => Boolean(el.closest("[inert]")))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(discard(page)).toBeHidden();
  await expect(form).toBeVisible();
  await expect(form.getByLabel("Nama")).toBeFocused();
  expect(await form.getByLabel("Nama").evaluate((el) => Boolean(el.closest("[inert]")))).toBe(false);
});

test("simpan lalu pindah halaman tidak dibalikkan oleh riwayat (I6)", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Tambah pengguna" }).click();
  const form = page.getByRole("dialog", { name: "Tambah pengguna" });
  await form.getByLabel("Nama").fill("pindah");
  await form.getByRole("button", { name: "Simpan" }).click();
  await expect(page).toHaveURL(/\/data\/$/);
  await page.waitForTimeout(800);
  expect(new URL(page.url()).pathname).toBe("/data/");
});

test("batas 3 toast membuang yang bukan gagal lebih dulu (I1)", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Toast gagal" }).click();
  await page.getByRole("button", { name: "Empat toast" }).click();
  const all = page.locator("[data-toast]");
  await expect(all).toHaveCount(3);
  await expect(all.filter({ hasText: "Gagal menyimpan transaksi" })).toHaveCount(1);
  await expect(all.filter({ hasText: "Toast 4" })).toHaveCount(1);
  await expect(page.getByRole("alert").filter({ hasText: "Gagal menyimpan transaksi" })).toHaveCount(1);
});

test("satu live region tetap ada, tanpa role status ganda per toast (I2)", async ({ page }) => {
  await open(page, "/perilaku/");
  await expect(page.locator("[role=status]")).toHaveCount(1);
  await page.getByRole("button", { name: "Toast berhasil" }).click();
  await expect(page.locator("[data-toast]")).toHaveCount(1);
  await expect(page.locator("[role=status]")).toHaveCount(1);
  await expect(page.locator("[role=status]")).toContainText("Transaksi disimpan");
});

test("toast beraksi tidak hilang sendiri; toast biasa berhenti saat disorot (I7)", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Hapus dan urungkan" }).click();
  const undo = page.locator("[data-toast]").filter({ hasText: "Pengguna dihapus" });
  await page.waitForTimeout(4600);
  await expect(undo).toBeVisible();
  await undo.getByRole("button", { name: "Tutup" }).click();

  await page.getByRole("button", { name: "Toast berhasil" }).click();
  const ok = page.locator("[data-toast]").filter({ hasText: "Transaksi disimpan" });
  await ok.hover();
  await page.waitForTimeout(4600);
  await expect(ok).toBeVisible();
  await page.mouse.move(5, 400);
  await expect(ok).toBeHidden({ timeout: 6000 });
});

test("Esc pada toast yang fokus menutupnya (I7)", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Toast gagal" }).click();
  const t = page.locator("[data-toast]").filter({ hasText: "Gagal menyimpan transaksi" });
  await t.getByRole("button", { name: "Tutup" }).focus();
  await page.keyboard.press("Escape");
  await expect(t).toBeHidden();
});

test("tabel: teks memuat, fokus kembali sesudah coba lagi, tanpa tombol bila tak ada onRetry (I8)", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Simulasi memuat" }).click();
  await expect(page.getByRole("status", { name: "Memuat data" })).toContainText("Memuat data...");
  await page.getByRole("button", { name: "Simulasi gagal", exact: true }).click();
  await page.getByRole("button", { name: "Coba lagi" }).click();
  await expect(page.locator("[data-table]")).toBeFocused();
  await page.getByRole("button", { name: "Gagal tanpa ulang" }).click();
  await expect(page.getByText("Gagal memuat data")).toBeVisible();
  await expect(page.getByRole("button", { name: "Coba lagi" })).toHaveCount(0);
});

test("breadcrumb tanpa href: bukan link dan tombol kembali HP dihilangkan", async ({ page }) => {
  await open(page, "/perilaku/tanpa-tautan/");
  const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
  await expect(crumbs.getByText("Pengaturan", { exact: true })).toBeVisible();
  await expect(crumbs.getByRole("link", { name: "Pengaturan" })).toHaveCount(0);
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(page.getByRole("link", { name: /^Kembali ke/ })).toHaveCount(0);
});

/** Riwayat bersih: Back dari halaman langsung keluar ke halaman awal, tanpa entri sisa. */
async function expectNoStaleEntry(page: Page, path: string) {
  await expect.poll(() => page.evaluate(() => Boolean((history.state as { nwOverlay?: boolean } | null)?.nwOverlay))).toBe(false);
  expect(new URL(page.url()).pathname).toBe(path);
  await page.goBack();
  await expect.poll(() => page.url()).toBe("about:blank");
}

test("simpan lalu pindah dengan router lambat: tetap di tujuan dan tanpa entri sisa (I6)", async ({ page }) => {
  await page.route(/\/data\/.*(txt|rsc)/, async (route) => {
    await new Promise((r) => setTimeout(r, 700));
    await route.continue();
  });
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Tambah pengguna" }).click();
  const form = page.getByRole("dialog", { name: "Tambah pengguna" });
  await form.getByLabel("Nama").fill("pindah");
  await form.getByRole("button", { name: "Simpan" }).click();
  await expect(page).toHaveURL(/\/data\/$/, { timeout: 15000 });
  await page.waitForTimeout(500);
  expect(new URL(page.url()).pathname).toBe("/data/");
  await page.goBack();
  await expect(page).toHaveURL(/\/perilaku\/$/);
  expect(await page.evaluate(() => Boolean((history.state as { nwOverlay?: boolean } | null)?.nwOverlay))).toBe(false);
});

test("tutup dengan tombol X tidak meninggalkan entri riwayat (I6)", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Tambah pengguna" }).click();
  const form = page.getByRole("dialog", { name: "Tambah pengguna" });
  await form.getByRole("button", { name: "Tutup" }).click();
  await expect(form).toBeHidden();
  await expectNoStaleEntry(page, "/perilaku/");
});

test("buka lalu langsung tutup tidak meninggalkan entri riwayat (I6)", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Tambah pengguna" }).click();
  await page.keyboard.press("Escape");
  await expectNoStaleEntry(page, "/perilaku/");
});

test("dua panel ditutup bersamaan tidak meninggalkan entri riwayat (I6)", async ({ page }) => {
  await open(page, "/perilaku/kiosk/");
  await page.getByRole("button", { name: "Buka dua panel" }).click();
  await page.getByRole("button", { name: "Tutup keduanya" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expectNoStaleEntry(page, "/perilaku/kiosk/");
});

test("kolom inline tidak membuat tabel berputar dan ketikan tidak tertimpa (N1)", async ({ page }) => {
  await open(page, "/perilaku/inline/");
  const search = page.getByPlaceholder("Cari");
  await search.fill("INV-11");
  await page.waitForTimeout(1000);
  await expect(search).toHaveValue("INV-11");
  await expect(page.getByText("INV-110").first()).toBeAttached();
  const renders = await page.evaluate(() => (window as unknown as { __renders?: number }).__renders ?? 0);
  expect(renders).toBeLessThan(80);
});

test("toast baru tidak pernah dibuang sendiri walau semua toast lain gagal (N3)", async ({ page }) => {
  await open(page, "/perilaku/");
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Toast gagal" }).click();
  await page.getByRole("button", { name: "Toast berhasil" }).click();
  const all = page.locator("[data-toast]");
  await expect(all).toHaveCount(3);
  await expect(all.filter({ hasText: "Transaksi disimpan" })).toHaveCount(1);
});

test("teks toast yang sama berturut-turut diumumkan ulang (N2)", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.evaluate(() => {
    const w = window as unknown as { __mut: number };
    w.__mut = 0;
    new MutationObserver((m) => (w.__mut += m.length)).observe(document.querySelector("[role=status]")!, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  });
  await page.getByRole("button", { name: "Toast berhasil" }).click();
  await page.waitForTimeout(300);
  const first = await page.evaluate(() => (window as unknown as { __mut: number }).__mut);
  await page.getByRole("button", { name: "Toast berhasil" }).click();
  await page.waitForTimeout(300);
  const second = await page.evaluate(() => (window as unknown as { __mut: number }).__mut);
  expect(second - first).toBeGreaterThanOrEqual(2);
  await expect(page.locator("[role=status]")).toContainText("Transaksi disimpan");
});

test("close paksa saat konfirmasi buang tampil mempertahankan konfirmasi (N4)", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Tambah pengguna" }).click();
  const form = page.getByRole("dialog", { name: "Tambah pengguna" });
  await form.getByLabel("Nama").fill("Budi");
  await page.keyboard.press("Escape");
  await expect(discard(page)).toBeVisible();
  await page.locator("dialog[open]").evaluate((n: HTMLDialogElement) => n.close());
  await expect(form).toBeVisible();
  await expect(discard(page)).toBeVisible();
});

test("galat teknis saat simpan diganti pesan baku, bukan pesan mentah", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Tambah pengguna" }).click();
  const form = page.getByRole("dialog", { name: "Tambah pengguna" });
  await form.getByLabel("Nama").fill("teknis");
  await form.getByRole("button", { name: "Simpan" }).click();
  await expect(form.getByRole("alert")).toHaveText("Gagal menyimpan. Periksa koneksi lalu coba lagi.");
  await expect(form).not.toContainText("Cannot read");
});

test("Alt+T melompat ke toast terbaru; Escape menutupnya", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Toast gagal" }).click();
  const t = page.locator("[data-toast]").filter({ hasText: "Gagal menyimpan transaksi" });
  await expect(t).toBeVisible();
  await expect(page.getByRole("region", { name: /Pemberitahuan/ })).toBeAttached();
  await page.keyboard.press("Alt+KeyT");
  await expect(t.getByRole("button", { name: "Tutup" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(t).toBeHidden();
});

test("simpan tidak menggantung bila browser tidak pernah mengirim popstate", async ({ page }) => {
  await open(page, "/perilaku/");
  await page.getByRole("button", { name: "Tambah pengguna" }).click();
  const form = page.getByRole("dialog", { name: "Tambah pengguna" });
  await form.getByLabel("Nama").fill("Budi");
  // history.back() yang tidak berbuat apa-apa: popstate tidak pernah datang.
  await page.evaluate(() => {
    window.history.back = () => {};
  });
  await form.getByRole("button", { name: "Simpan" }).click();
  await expect(form).toBeHidden({ timeout: 3000 });
  await expect(page.locator("[data-toast]").filter({ hasText: "Pengguna disimpan" })).toBeVisible();
});
