import { expect, test, type Locator, type Page } from "@playwright/test";

/** Nilai dari spec §5 (Visual dan dua gaya). */
const INK = "rgb(31, 26, 20)";
const PAPER = "rgb(251, 248, 243)";
const ACCENT = "rgb(255, 106, 0)";
const BUTTON = "rgb(194, 65, 12)";
const WHITE = "rgb(255, 255, 255)";
const FUN_TINT = "rgb(255, 230, 210)";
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

test("aksen klien tetap cukup satu variabel", async ({ page }) => {
  await open(page, "/tokens/", "pro");
  await page.evaluate(() => document.documentElement.style.setProperty("--nw-accent", "#2563eb"));
  const style = await css(primary(page), ["background-color"]);
  expect(style["background-color"]).not.toBe(BUTTON);
  expect(await contrast(primary(page))).toBeGreaterThanOrEqual(4.5);
});
