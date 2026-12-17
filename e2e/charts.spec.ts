import { expect, test } from "@playwright/test";
import { expectCleanLayout, VIEWPORTS } from "./checks";

test("dashboard: jenis dan periode diingat di alamat dan penyimpanan; pilihan usang diganti", async ({ page }) => {
  await page.goto("/dashboard/");
  const card = page.locator("section", { has: page.getByRole("heading", { name: "Penjualan per kategori" }) });
  await card.getByLabel("Jenis grafik Penjualan per kategori").selectOption("hbar");
  await card.getByLabel("Periode Penjualan per kategori").selectOption("3b");
  await expect(page).toHaveURL(/c\.kategori=hbar/);
  await expect(page).toHaveURL(/p\.kategori=3b/);
  await page.reload();
  await expect(card.getByLabel("Jenis grafik Penjualan per kategori")).toHaveValue("hbar");
  await expect(card.getByLabel("Periode Penjualan per kategori")).toHaveValue("3b");

  // Dari simpanan saja (alamat bersih), dan jenis yang tak diizinkan jatuh ke pilihan pertama.
  await page.evaluate(() => localStorage.setItem("nini:chart:demo:selisih", JSON.stringify({ kind: "pie", period: "7h" })));
  await page.goto("/dashboard/");
  const gap = page.locator("section", { has: page.getByRole("heading", { name: /Selisih kas/ }) });
  await expect(gap.getByLabel(/Periode Selisih kas/)).toHaveValue("7h");
  await expect(gap.getByLabel(/Jenis grafik/)).toHaveCount(0); // hanya satu jenis yang boleh
});

test("dashboard: tampilan tabel, kosong, memuat, dan gagal", async ({ page }) => {
  await page.goto("/dashboard/");
  const sales = page.locator("section", { has: page.getByRole("heading", { name: "Penjualan dan pengeluaran" }) });
  await expect(sales.getByRole("listitem").filter({ hasText: "Pengeluaran" })).toBeVisible(); // legenda 2 seri
  await sales.getByRole("button", { name: "Tabel" }).click();
  await expect(sales.getByRole("table")).toBeVisible();
  await expect(sales.getByRole("cell", { name: /Rp/ }).first()).toBeVisible();

  await expect(page.getByText("Belum ada data")).toBeVisible();
  await page.getByRole("button", { name: "Simulasi gagal" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Gagal memuat data" })).toBeVisible();
  await page.getByRole("button", { name: "Coba lagi" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Gagal memuat data" })).toHaveCount(0);
  await page.getByRole("button", { name: "Simulasi memuat" }).click();
  await expect(page.getByRole("status", { name: /Memuat/ })).toBeVisible();
});

test("dashboard: tooltip bisa dicapai dengan papan ketik", async ({ page }) => {
  await page.goto("/dashboard/");
  const card = page.locator("section", { has: page.getByRole("heading", { name: "Penjualan per kategori" }) });
  const chart = card.locator(".recharts-wrapper svg").first();
  await chart.focus();
  await page.keyboard.press("ArrowRight");
  await expect(card.locator(".recharts-tooltip-wrapper")).toContainText("Rp");
});

test("dashboard: tanpa scroll ke samping dan tanpa error konsol di 320-2560px", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/dashboard/");
  for (const [w, h] of VIEWPORTS) {
    await page.setViewportSize({ width: w, height: h });
    await expectCleanLayout(page, `${w}x${h}`);
  }
  expect(errors).toEqual([]);
});

test("dashboard: irisan donat bisa dijelajahi dengan papan ketik", async ({ page }) => {
  await page.goto("/dashboard/");
  const card = page.locator("section", { has: page.getByRole("heading", { name: "Penerimaan per metode bayar" }) });
  await expect(card.getByLabel(/Jenis grafik/)).toHaveValue("donut");
  const chart = card.locator(".recharts-wrapper svg").first();
  await chart.focus();
  await expect(chart).toBeFocused();
  await page.keyboard.press("ArrowRight");
  const tip = card.locator(".recharts-tooltip-wrapper");
  await expect(tip).toContainText("Rp");
  const first = await tip.textContent();
  await page.keyboard.press("ArrowRight");
  await expect(tip).not.toHaveText(first ?? "");
});
