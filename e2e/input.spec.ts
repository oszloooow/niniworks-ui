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
