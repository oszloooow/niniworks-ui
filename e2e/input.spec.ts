import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/form/");
  // Tunggu hidrasi sebelum mengetik.
  await expect(page.getByText("Developed by Niniworks").first()).toBeAttached();
});

test("nominal: polos saat fokus, diformat saat blur, tempelan bank benar", async ({ page }) => {
  const nominal = page.getByRole("textbox", { name: "Nominal" });
  await expect(nominal).toHaveValue("1.250.000");
  await expect(nominal).toHaveAttribute("inputmode", "numeric");
  await nominal.focus();
  await expect(nominal).toHaveValue("1250000");
  await nominal.fill("1.500.000,00");
  await nominal.blur();
  await expect(nominal).toHaveValue("1.500.000");

  // Ketikan sesudah koma tidak boleh menambah nol.
  await nominal.focus();
  await nominal.fill("");
  await nominal.pressSequentially("1500,00");
  await nominal.blur();
  await expect(nominal).toHaveValue("1.500");

  await nominal.focus();
  await nominal.fill("0");
  await nominal.blur();
  await expect(nominal).toHaveValue("0");
  await nominal.focus();
  await nominal.fill("");
  await nominal.blur();
  await expect(nominal).toHaveValue("");
});

test("desimal: koma dipertahankan saat mengetik", async ({ page }) => {
  const jumlah = page.getByRole("textbox", { name: "Jumlah" });
  await expect(jumlah).toHaveAttribute("inputmode", "decimal");
  await jumlah.pressSequentially("1234,05");
  await expect(jumlah).toHaveValue("1234,05");
  await jumlah.blur();
  await expect(jumlah).toHaveValue("1.234,05");
  await jumlah.focus();
  await expect(jumlah).toHaveValue("1234,05");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(jumlah).toHaveValue("");
});

test("Tab ke nominal menyeleksi semua, ketikan mengganti nilai lama", async ({ page }) => {
  await page.getByRole("combobox", { name: "Kategori" }).focus();
  await page.keyboard.press("Tab");
  await page.keyboard.type("750");
  await expect(page.getByRole("textbox", { name: "Nominal" })).toHaveValue("750");
});

test("desimal diketik satu per satu: titik ribuan dan titik desimal", async ({ page }) => {
  const jumlah = page.getByRole("textbox", { name: "Jumlah" });
  for (const [ketik, hasil] of [
    ["1.500", "1.500"],
    ["1.5", "1,5"],
    ["0.500", "0,5"],
    ["2,123456789", "2,123457"],
  ]) {
    await jumlah.focus();
    await jumlah.fill("");
    await jumlah.pressSequentially(ketik);
    await expect(jumlah).toHaveValue(ketik);
    await jumlah.blur();
    await expect(jumlah).toHaveValue(hasil);
  }
});

test("nominal: format Inggris, diketik satu per satu maupun ditempel", async ({ page }) => {
  const nominal = page.getByRole("textbox", { name: "Nominal" });
  for (const teks of ["1500000.00", "1,500,000.00", "1,500,000", "1.500.000,00"]) {
    for (const cara of ["ketik", "tempel"]) {
      await nominal.focus();
      await nominal.fill("");
      if (cara === "ketik") await nominal.pressSequentially(teks);
      else await nominal.fill(teks);
      await nominal.blur();
      await expect(nominal, `${cara} ${teks}`).toHaveValue("1.500.000");
    }
  }
});

test.describe("isian angka: minus, tombol tanda, kursor", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/perilaku/angka/");
    await expect(page.getByText("Developed by Niniworks").first()).toBeAttached();
  });
  // End di WebKit macOS tidak memindah kursor; taruh kursor di akhir lewat DOM.
  const keEnd = (el: import("@playwright/test").Locator) =>
    el.evaluate((node: HTMLInputElement) => node.setSelectionRange(node.value.length, node.value.length));
  const nilai = async (page: import("@playwright/test").Page) =>
    JSON.parse((await page.getByTestId("nilai").textContent()) ?? "{}");

  test("nilai negatif tanpa allowNegative tidak dibalik diam-diam saat diedit", async ({ page }) => {
    const saldo = page.getByRole("textbox", { name: "Saldo lama" });
    await saldo.focus();
    await expect(saldo).toHaveValue("-25000");
    await keEnd(saldo);
    await saldo.press("Backspace");
    expect((await nilai(page)).saldo).toBe(-2500);
    await saldo.blur();
    await expect(saldo).not.toHaveValue(/^2/);
    // Tanpa allowNegative tidak ada tombol tanda.
    await expect(page.getByRole("button", { name: "Ubah tanda plus/minus" })).toHaveCount(2);
  });

  test("tombol ± membalik tanda tanpa papan ketik minus (iPhone)", async ({ page }) => {
    const selisih = page.getByRole("textbox", { name: "Selisih kas" });
    const tanda = page.getByRole("button", { name: "Ubah tanda plus/minus" }).first();
    await tanda.click();
    await expect(selisih).toBeFocused();
    await page.keyboard.type("5000");
    expect((await nilai(page)).selisih).toBe(-5000);
    await tanda.click();
    expect((await nilai(page)).selisih).toBe(5000);
    await tanda.click();
    await selisih.blur();
    expect((await nilai(page)).selisih).toBe(-5000);
    await expect(selisih).toHaveValue("-5.000");

    const koreksi = page.getByRole("textbox", { name: "Koreksi stok" });
    await koreksi.pressSequentially("2,5");
    await page.getByRole("button", { name: "Ubah tanda plus/minus" }).nth(1).click();
    expect((await nilai(page)).koreksi).toBe(-2.5);
    await expect(koreksi).toHaveValue("-2,5");
  });

  test("kursor tidak melompat ke akhir saat karakter dibuang atau format berganti", async ({ page }) => {
    const selisih = page.getByRole("textbox", { name: "Selisih kas" });
    await selisih.pressSequentially("1500");
    await selisih.press("ArrowLeft");
    await selisih.press("ArrowLeft");
    await page.keyboard.type("x"); // dibuang
    await page.keyboard.type("9");
    await expect(selisih).toHaveValue("15900");

    // Fokus ulang dari format "15.900": kursor tetap sesudah angka yang sama.
    await selisih.blur();
    await expect(selisih).toHaveValue("15.900");
    // Klik tepat sesudah "15." seperti pengguna (posisi x diukur dari font isian).
    const x = await selisih.evaluate((el: HTMLInputElement) => {
      const style = getComputedStyle(el);
      const ctx = document.createElement("canvas").getContext("2d")!;
      ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      return parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth) + ctx.measureText("15.").width;
    });
    await selisih.click({ position: { x, y: 22 } });
    await page.keyboard.type("7");
    await expect(selisih).toHaveValue("157900");
  });

  test("desimal lebih dari 6 angka tidak dibulatkan saat diedit", async ({ page }) => {
    const berat = page.getByRole("textbox", { name: "Berat presisi" });
    await expect(berat).toHaveValue("1,123457");
    await berat.focus();
    await expect(berat).toHaveValue("1,1234567");
    await keEnd(berat);
    await page.keyboard.type("8");
    expect((await nilai(page)).berat).toBe(1.12345678);
  });
});
