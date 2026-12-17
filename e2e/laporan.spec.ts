import { expect, test } from "@playwright/test";
import ExcelJS from "exceljs";
import { readFileSync } from "node:fs";

test("laporan: export Excel memuat 250 baris, angka tetap angka, rumus dinetralkan, nama berkas aman", async ({ page }) => {
  await page.goto("/laporan/");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export Excel" }).click()]);
  expect(dl.suggestedFilename()).toMatch(/^Laporan-Laporan-Penjualan_\d{4}-\d{2}-\d{2}_sd_\d{4}-\d{2}-\d{2}\.xlsx$/);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(readFileSync((await dl.path())!) as unknown as ArrayBuffer);
  const ws = wb.worksheets[0];
  expect(String(ws.getCell("A1").value)).toBe("Toko Maju Jaya");
  let header = 0;
  ws.eachRow((r, i) => {
    if (r.getCell(1).value === "Tanggal") header = i;
  });
  expect(ws.rowCount - header).toBe(250);
  expect(typeof ws.getRow(header + 1).getCell(5).value).toBe("number");
  const flat: string[] = [];
  ws.eachRow((r) => r.eachCell((c) => flat.push(String(c.value))));
  expect(flat.join("|")).not.toContain("internal-");
  expect(flat.some((t) => /^[=+\-@]/.test(t))).toBe(false);
  await expect(page.getByText("Export selesai", { exact: true })).toBeVisible();
});

test("laporan: data lebih dari batas ditolak dengan pesan jelas", async ({ page }) => {
  await page.goto("/laporan/");
  await page.getByRole("button", { name: "Simulasi data sangat banyak" }).click();
  let downloaded = false;
  page.on("download", () => (downloaded = true));
  await page.getByRole("button", { name: "Export Excel" }).click();
  await expect(page.locator("p", { hasText: /Persempit filter atau periode/ })).toBeVisible();
  await page.waitForTimeout(500);
  expect(downloaded).toBe(false);
});

test("laporan: tanpa data tetap bisa diexport (judul kolom saja)", async ({ page }) => {
  await page.goto("/laporan/");
  await page.getByRole("button", { name: "Simulasi tanpa data" }).click();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export Excel" }).click()]);
  expect(dl.suggestedFilename()).toMatch(/\.xlsx$/);
});

test("laporan: cetak A4 tanpa sidebar, tombol, dan kredit; semua baris; judul kolom diulang", async ({ page, browserName }) => {
  await page.goto("/laporan/");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("aside")).toBeHidden();
  await expect(page.getByRole("button", { name: "Export Excel" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Cetak" })).toBeHidden();
  await expect(page.getByText("Developed by Niniworks")).toBeHidden();
  const head = page.getByTestId("print-header");
  await expect(head).toBeVisible();
  await expect(head).toContainText("Toko Maju Jaya");
  await expect(head).toContainText("Laporan Penjualan");
  await expect(head).toContainText("Periode:");
  await expect(head).toContainText(/Dibuat: \d/);
  await expect(page.getByTestId("print-table").locator("tbody tr")).toHaveCount(250);
  const css = await page.evaluate(() => {
    const t = document.querySelector("[data-testid=print-table]")!;
    return {
      thead: getComputedStyle(t.querySelector("thead")!).display,
      tr: getComputedStyle(t.querySelector("tbody tr")!).breakInside,
    };
  });
  expect(css.thead).toBe("table-header-group");
  expect(css.tr).toBe("avoid");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  if (browserName === "chromium") {
    const pdf = await page.pdf({ preferCSSPageSize: true });
    const text = pdf.toString("latin1");
    const pages = (text.match(/\/Type\s*\/Page[^s]/g) ?? []).length;
    expect(pages).toBeGreaterThan(3);
    expect(text).toMatch(/MediaBox \[0 0 59[45]\.\d+ 841\.\d+\]/); // A4
  }
});

for (const gaya of ["pro", "fun"] as const) {
  test(`laporan: cetak gaya ${gaya} polos dan terang, tanpa kontrol grafik, warna seri tetap`, async ({ page, browserName }, testInfo) => {
    await page.goto("/laporan/");
    await page.evaluate((g) => document.documentElement.setAttribute("data-gaya", g), gaya);
    await page.getByLabel("Periode Penjualan harian").waitFor();
    await page.emulateMedia({ media: "print" });

    const area = page.locator("main section", { has: page.getByRole("heading", { name: "Penjualan harian" }) });
    await expect(area).toBeVisible();
    // I1: tidak ada tombol, pilihan, atau kontrol di area grafik tercetak.
    await expect(area.locator("button:visible, select:visible")).toHaveCount(0);

    const info = await page.evaluate(() => {
      const cs = (el: Element) => getComputedStyle(el);
      const cards = [...document.querySelectorAll("main section")];
      const line = document.querySelector(".recharts-line-curve, .recharts-bar-rectangle path, .recharts-rectangle");
      const stat = document.querySelector("main section p")!;
      return {
        bodyBg: cs(document.body).backgroundColor,
        cardShadows: cards.map((c) => cs(c).boxShadow),
        cardBgs: cards.map((c) => cs(c).backgroundColor),
        seriesStroke: line ? cs(line).stroke || cs(line).fill : null,
        adjust: line ? cs(line.closest("svg")!).getPropertyValue("print-color-adjust") : null,
        legendCount: document.querySelectorAll("main [aria-label=Legenda]").length,
        statColor: cs(stat).color,
      };
    });
    expect(info.bodyBg).toBe("rgb(255, 255, 255)"); // nini-ignore: nilai computed style yang diharapkan saat cetak
    expect(info.cardShadows.every((x) => x === "none")).toBe(true);
    expect(info.cardBgs.every((x) => x === "rgb(255, 255, 255)")).toBe(true); // nini-ignore: nilai computed style yang diharapkan saat cetak
    // nini-ignore: nilai computed style yang diharapkan saat cetak
    expect(info.seriesStroke).toBe("rgb(37, 125, 224)"); // --nw-series-1 tetap
    expect(info.adjust).toBe("exact");
    // Grafik satu seri tidak punya legenda; warna seri saja yang harus tetap di cetakan.
    expect(info.legendCount).toBe(0);

    await area.screenshot({ path: testInfo.outputPath(`cetak-grafik-${gaya}.png`) });
    if (browserName === "chromium") {
      const pdf = await page.pdf({ preferCSSPageSize: true });
      const text = pdf.toString("latin1");
      expect(text).toMatch(/MediaBox \[0 0 59[45]\.\d+ 841\.\d+\]/);
      expect((text.match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBeGreaterThan(3);
    }
  });
}
