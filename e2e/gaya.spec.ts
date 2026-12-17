import { expect, test, type Locator, type Page } from "@playwright/test";
import { layoutProblems } from "./checks";

/** Nilai dari spec §5 (Visual dan dua gaya). */
const INK = "rgb(31, 26, 20)"; // nini-ignore: nilai computed style yang diharapkan dari token
const PAPER = "rgb(251, 248, 243)"; // nini-ignore: nilai computed style yang diharapkan dari token
const ACCENT = "rgb(255, 106, 0)"; // nini-ignore: nilai computed style yang diharapkan dari token
const BUTTON = "rgb(194, 65, 12)"; // nini-ignore: nilai computed style yang diharapkan dari token
const WHITE = "rgb(255, 255, 255)"; // nini-ignore: nilai computed style yang diharapkan dari token
const FUN_TINT = "rgb(255, 230, 210)"; // nini-ignore: nilai computed style yang diharapkan dari token
const FUN_SHADOW = `${INK} 0px 3px 0px 0px`;

async function open(page: Page, path: string, gaya: "pro" | "fun") {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(path);
  // Tunggu hidrasi (footer baru muncul setelah efek jalan): React menulis ulang atribut <html>.
  await expect(page.getByText("Developed by Niniworks").first()).toBeAttached();
  // Gaya dibedakan lewat CSS saja: cukup ganti atribut di <html>.
  await page.evaluate((g) => document.documentElement.setAttribute("data-gaya", g), gaya);
  await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
}

function css(el: Locator, props: string[], pseudo?: "::before" | "::after") {
  return el.evaluate(
    (node, [keys, pseudoEl]) => {
      const style = getComputedStyle(node, pseudoEl as string | undefined);
      return Object.fromEntries((keys as string[]).map((k) => [k, style.getPropertyValue(k)]));
    },
    [props, pseudo] as const,
  );
}

/** Rasio kontras teks terhadap latar pertama yang tidak transparan. */
function contrast(el: Locator) {
  return el.evaluate((node) => {
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const rgba = (color: string) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      return [...ctx.getImageData(0, 0, 1, 1).data];
    };
    const lum = (c: number[]) => {
      const [r, g, b] = c.slice(0, 3).map((v) => {
        const s = v / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    let bg = [255, 255, 255, 255];
    for (let n: Element | null = node; n; n = n.parentElement) {
      const c = rgba(getComputedStyle(n).backgroundColor);
      if (c[3] === 255) {
        bg = c;
        break;
      }
    }
    const [hi, lo] = [lum(rgba(getComputedStyle(node).color)), lum(bg)].sort((a, b) => b - a);
    return (hi + 0.05) / (lo + 0.05);
  });
}

const activeMenu = (page: Page) => page.locator("aside nav a[aria-current=page]");
const status = (page: Page) => page.locator("main table tbody").getByText("Lunas", { exact: true }).first();
const activeTab = (page: Page) => page.getByRole("tab", { selected: true });
const primary = (page: Page) => page.getByRole("button", { name: "Simpan Data" });

test("situs demo memakai gaya pro di <html>", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-gaya", "pro");
});

for (const gaya of ["pro", "fun"] as const) {
  test.describe(`gaya ${gaya}`, () => {
    test("dasar: latar kertas, tinta, tombol utama", async ({ page }) => {
      await open(page, "/tokens/", gaya);
      expect(await css(page.locator("body"), ["background-color", "color"])).toEqual({
        "background-color": PAPER,
        color: INK,
      });
      expect(
        await css(primary(page), ["background-color", "color", "border-top-color", "border-top-left-radius", "box-shadow"]),
      ).toEqual({
        "background-color": BUTTON,
        color: WHITE,
        "border-top-color": INK,
        "border-top-left-radius": "4px",
        "box-shadow": gaya === "pro" ? "none" : `${ACCENT} 4px 4px 0px 0px`,
      });
      expect((await primary(page).boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(await contrast(primary(page))).toBeGreaterThanOrEqual(4.5);
    });

    test("menu aktif", async ({ page }) => {
      await open(page, "/data/", gaya);
      const menu = activeMenu(page);
      const style = await css(menu, [
        "background-color", "color", "border-top-width", "border-top-color", "border-top-left-radius", "box-shadow",
      ]);
      const drop = await css(menu, ["content", "background-color"], "::after");
      if (gaya === "pro") {
        expect(style).toMatchObject({ "background-color": INK, color: WHITE, "box-shadow": "none" });
        expect(drop).toEqual({ content: '""', "background-color": ACCENT });
      } else {
        expect(style).toMatchObject({
          "background-color": FUN_TINT,
          color: INK,
          "border-top-width": "2px",
          "border-top-color": INK,
          "box-shadow": FUN_SHADOW,
        });
        expect(drop.content).toBe("none");
      }
      expect(style["border-top-left-radius"]).toBe("8px");
      expect(await contrast(menu)).toBeGreaterThanOrEqual(4.5);
    });

    test("tab aktif", async ({ page }) => {
      await open(page, "/tokens/", gaya);
      const tab = activeTab(page);
      const style = await css(tab, [
        "background-color", "border-top-width", "border-top-color", "border-bottom-width", "border-bottom-color",
        "border-bottom-left-radius", "box-shadow",
      ]);
      const drop = await css(tab, ["content", "background-color"], "::after");
      if (gaya === "pro") {
        expect(style).toMatchObject({
          "border-bottom-width": "3px",
          "border-bottom-color": ACCENT,
          "border-bottom-left-radius": "0px",
          "box-shadow": "none",
        });
        expect(drop).toEqual({ content: '""', "background-color": ACCENT });
      } else {
        expect(style).toMatchObject({
          "background-color": FUN_TINT,
          "border-top-width": "2px",
          "border-top-color": INK,
          "border-bottom-left-radius": "8px",
          "box-shadow": FUN_SHADOW,
        });
        expect(drop.content).toBe("none");
      }
      expect(await contrast(tab)).toBeGreaterThanOrEqual(4.5);
    });

    test("status", async ({ page }) => {
      await open(page, "/data/", gaya);
      const badge = status(page);
      const style = await css(badge, ["border-top-width", "border-top-color", "border-top-left-radius", "box-shadow", "color"]);
      expect(style).toMatchObject({ "box-shadow": "none", "border-top-left-radius": "6px", color: INK });
      const drop = await css(badge, ["content", "border-bottom-left-radius"], "::before");
      if (gaya === "pro") {
        expect(style["border-top-width"]).toBe("0px");
        expect(drop).toEqual({ content: '""', "border-bottom-left-radius": "2px" });
      } else {
        expect(style).toMatchObject({ "border-top-width": "2px", "border-top-color": INK });
        expect(drop.content).toBe("none");
      }
      // Latar = warna status 10% (pro) atau 18% (fun) di atas putih.
      const [r] = await badge.evaluate((node) => {
        const ctx = document.createElement("canvas").getContext("2d")!;
        ctx.fillStyle = getComputedStyle(node).backgroundColor;
        ctx.fillRect(0, 0, 1, 1);
        return [...ctx.getImageData(0, 0, 1, 1).data];
      });
      const mix = gaya === "pro" ? 0.1 : 0.18;
      expect(Math.abs(r - (255 - (255 - 0x15) * mix))).toBeLessThanOrEqual(2);
      expect(await contrast(badge)).toBeGreaterThanOrEqual(4.5);
    });

    test("menu aktif di bottom bar HP ikut gaya", async ({ page }) => {
      await open(page, "/data/", gaya);
      await page.setViewportSize({ width: 390, height: 844 });
      const menu = page.locator("nav[aria-label='Navigasi bawah'] a[aria-current=page]");
      expect(await css(menu, ["background-color"])).toEqual({ "background-color": gaya === "pro" ? INK : FUN_TINT });
      expect(await contrast(menu)).toBeGreaterThanOrEqual(4.5);
    });
  });
}

test("komponen umpan balik di gaya fun: form, konfirmasi buang, toast, keadaan gagal", async ({ page }) => {
  await open(page, "/perilaku/", "fun");
  await page.getByRole("button", { name: "Toast gagal" }).click();
  const toast = page.locator("[data-toast]").first();
  expect(await css(toast, ["border-top-color"])).toEqual({ "border-top-color": INK });
  // Ditutup dulu: toast yang pindah ke dalam dialog (top layer) terhitung "di luar wadah" dialog oleh layoutProblems.
  await toast.getByRole("button", { name: "Tutup" }).click();
  await page.getByRole("button", { name: "Simulasi gagal" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Periksa koneksi internet" })).toBeVisible();
  await page.getByRole("button", { name: "Tambah pengguna" }).click();
  const form = page.getByRole("dialog", { name: "Tambah pengguna" });
  await form.getByLabel("Nama").fill("Budi");
  await page.keyboard.press("Escape");
  const ask = page.getByRole("alertdialog", { name: "Buang perubahan?" });
  await expect(ask).toBeVisible();
  expect(await css(ask, ["border-top-color", "background-color"])).toEqual({ "border-top-color": INK, "background-color": PAPER });
  // Tombol utama di gaya fun tetap berbayangan aksen di dalam dialog.
  const save = form.getByRole("button", { name: "Simpan" });
  expect((await css(save, ["box-shadow"]))["box-shadow"]).toContain("4px 4px 0px");
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await layoutProblems(page), `${width}px`).toEqual([]);
  }
});

test("aksen klien tetap cukup satu variabel", async ({ page }) => {
  await open(page, "/tokens/", "pro");
  // nini-ignore: uji bahwa gaya mengikuti penggantian variabel warna
  await page.evaluate(() => document.documentElement.style.setProperty("--nw-accent", "#2563eb"));
  const style = await css(primary(page), ["background-color"]);
  expect(style["background-color"]).not.toBe(BUTTON);
  expect(await contrast(primary(page))).toBeGreaterThanOrEqual(4.5);
});

const borders = (el: Locator) => css(el, ["border-top-width", "border-top-color"]);
// Chromium membulatkan garis 1,5px ke bawah jadi 1px saat menggambar (di 1x maupun 2x); lebar
// gambarnya dibuktikan di WebKit, di Chromium dibuktikan lebar yang ditulis di CSS (lihat inked).
const inkLine = (browser: string) => ({
  "border-top-width": browser === "webkit" ? "1.5px" : "1px",
  "border-top-color": INK,
});

/** Lebar garis atas yang ditulis di aturan CSS yang cocok (tanpa reset universal "*"). */
function authoredBorder(el: Locator) {
  return el.evaluate((node) => {
    const found = new Set<string>();
    const walk = (rules: CSSRuleList) => {
      for (const rule of Array.from(rules)) {
        if ("cssRules" in rule && (rule as CSSGroupingRule).cssRules) walk((rule as CSSGroupingRule).cssRules);
        if (!(rule instanceof CSSStyleRule) || rule.selectorText.includes("*")) continue;
        const width = rule.style.borderTopWidth;
        if (!width) continue;
        try {
          if (node.matches(rule.selectorText)) found.add(width);
        } catch {
          /* selektor yang tidak dikenal browser ini */
        }
      }
    };
    for (const sheet of Array.from(document.styleSheets)) walk(sheet.cssRules);
    return [...found];
  });
}

/** Garis tinta 1,5px: terukur di WebKit, dan di kedua browser memang ditulis 1,5px di CSS. */
async function inked(el: Locator, browser: string) {
  expect(await borders(el)).toEqual(inkLine(browser));
  expect(await authoredBorder(el)).toEqual(["1.5px"]);
}

for (const gaya of ["pro", "fun"] as const) {
  test.describe(`dasar bersama, gaya ${gaya}`, () => {
    // Di layar 1x garis 1,5px dibulatkan jadi 1px, jadi lebar garis diukur di 2x.
    test.use({ deviceScaleFactor: 2 });

    test("sakelar mati: jalur terang bergaris tinta, tanpa bayangan", async ({ page, browserName }) => {
      await open(page, "/form/", gaya);
      await page.getByRole("button", { name: /Catatan & Pengaturan/ }).click();
      const track = page.getByRole("switch");
      await expect(track).toHaveAttribute("aria-checked", "false");
      await inked(track, browserName);
      expect(await css(track, ["background-color"])).not.toEqual({ "background-color": INK });
      const knob = track.locator("span");
      expect(await css(knob, ["box-shadow"])).toEqual({ "box-shadow": "none" });
      await inked(knob, browserName);
      // Kenop tetap di dalam jalur, mati maupun hidup.
      for (const checked of ["false", "true"]) {
        await expect(track).toHaveAttribute("aria-checked", checked);
        const [outer, inner] = [(await track.boundingBox())!, (await knob.boundingBox())!];
        expect(inner.x).toBeGreaterThanOrEqual(outer.x);
        expect(inner.y).toBeGreaterThanOrEqual(outer.y);
        expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width);
        expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height);
        if (checked === "false") await track.click();
      }
    });

    test("input, select, dan kontrol tabel bergaris tinta 1,5px", async ({ page, browserName }) => {
      await open(page, "/form/", gaya);
      for (const el of [page.getByRole("textbox").first(), page.getByRole("combobox").first()]) {
        await inked(el, browserName);
      }
      await open(page, "/data/", gaya);
      for (const el of [
        page.getByRole("searchbox"),
        page.getByRole("button", { name: "Nyaman" }),
        page.getByRole("combobox", { name: "Baris per halaman" }),
        page.getByRole("button", { name: "Halaman sebelumnya" }),
        page.getByRole("button", { name: "2", exact: true }),
        page.getByRole("button", { name: "Halaman berikutnya" }),
      ]) {
        await inked(el, browserName);
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await inked(page.getByRole("combobox", { name: "Urutkan" }), browserName);
    });

    test("kotak centang bergaris tinta 1,5px, mati maupun tercentang", async ({ page, browserName }) => {
      await open(page, "/form/", gaya);
      await page.getByRole("button", { name: /Catatan & Pengaturan/ }).click();
      const box = page.getByRole("checkbox", { name: /nota fisik/ });
      await expect(box).toBeChecked();
      await inked(box, browserName);
      expect(await css(box, ["background-color"])).toEqual({ "background-color": BUTTON });
      await box.click();
      await expect(box).not.toBeChecked();
      await inked(box, browserName);
      expect(await css(box, ["background-color"])).toEqual({ "background-color": WHITE });
    });

    test("halaman aktif di navigasi tabel bersudut 8px, tombol lain 4px", async ({ page }) => {
      await open(page, "/data/", gaya);
      const nav = page.getByRole("navigation", { name: "Navigasi halaman" });
      const radius = (el: Locator) => css(el, ["border-top-left-radius"]);
      expect(await radius(nav.locator("[aria-current=page]"))).toEqual({ "border-top-left-radius": "8px" });
      expect(await radius(nav.getByRole("button", { name: "2", exact: true }))).toEqual({ "border-top-left-radius": "4px" });
    });

    test("tombol soft tetap terbaca saat disorot (>= 4,5:1)", async ({ page }) => {
      await open(page, "/tokens/", gaya);
      const soft = page.getByRole("button", { name: "Tindakan Halus" });
      expect(await contrast(soft)).toBeGreaterThanOrEqual(4.5);
      const before = await css(soft, ["background-color"]);
      await soft.hover();
      // Hover benar-benar mengubah latar, dan teks tetap terbaca di atasnya.
      expect(await css(soft, ["background-color"])).not.toEqual(before);
      expect(await contrast(soft)).toBeGreaterThanOrEqual(4.5);
    });

    test("semua halaman rapi di 320px", async ({ page }) => {
      for (const path of ["/", "/data/", "/form/", "/login/", "/register/", "/lupa-password/", "/pengguna/", "/profil/", "/pengaturan/", "/riwayat/", "/dashboard/", "/laporan/"]) {
        await open(page, path, gaya);
        await page.setViewportSize({ width: 320, height: 568 });
        expect(await layoutProblems(page), path).toEqual([]);
      }
    });

    test("wadah memakai kertas yang sama dengan kartu", async ({ page }) => {
      const paper = { "background-color": PAPER };
      await open(page, "/data/", gaya);
      expect(await css(page.locator("main table").locator(".."), ["background-color"])).toEqual(paper);
      await page.setViewportSize({ width: 390, height: 844 });
      expect(await css(page.locator("main article").first(), ["background-color"])).toEqual(paper);
      await page.getByRole("searchbox").fill("tidak-ada-data-ini");
      const empty = page.getByRole("heading", { name: "Data tidak ditemukan" }).locator("../..");
      expect(await css(empty, ["background-color"])).toEqual(paper);
      await open(page, "/form/", gaya);
      expect(await css(page.locator("main form section").first(), ["background-color"])).toEqual(paper);
      await open(page, "/tokens/", gaya);
      const accordion = page.getByRole("button", { name: /scroll horizontal/ }).locator("../..");
      expect(await css(accordion, ["background-color"])).toEqual(paper);
    });

    test("tab satu baris tanpa geser samping di 320px", async ({ page }) => {
      await open(page, "/tokens/", gaya);
      await page.setViewportSize({ width: 320, height: 568 });
      for (const tab of await page.getByRole("tab").all()) {
        expect(await css(tab, ["white-space"])).toEqual({ "white-space": "nowrap" });
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    });

    test("teks redup tetap terbaca di latar soft", async ({ page }) => {
      await open(page, "/tokens/", gaya);
      const ghost = page.getByRole("button", { name: "Lainnya", exact: true }).first();
      await ghost.hover();
      // Kedua token teks redup, di atas latar soft.
      for (const token of ["--nw-ink-muted", "--nw-ink-subtle"]) {
        await ghost.evaluate((node, name) => {
          (node as HTMLElement).style.color = `var(${name})`;
          (node as HTMLElement).style.backgroundColor = "var(--nw-soft)";
        }, token);
        expect(await contrast(ghost), token).toBeGreaterThanOrEqual(4.5);
      }
    });

    test("warna teks menu aktif mengikuti variabel", async ({ page }) => {
      test.skip(gaya === "fun", "fun memakai tinta");
      await open(page, "/data/", gaya);
      // nini-ignore: uji bahwa gaya mengikuti penggantian variabel warna
      await page.evaluate(() => document.documentElement.style.setProperty("--nw-surface", "#fefefe"));
      // nini-ignore: uji bahwa gaya mengikuti penggantian variabel warna
      expect(await css(activeMenu(page), ["color"])).toEqual({ color: "rgb(254, 254, 254)" });
    });
  });
}
