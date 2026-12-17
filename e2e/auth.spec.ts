import { expect, test, type Page } from "@playwright/test";

/*
 * Halaman demo memakai adapter palsu (src/components/demo-auth.ts):
 * password "salah123" gagal login, OTP 123456 benar, OTP 000000 kedaluwarsa saat menyimpan.
 */

async function open(page: Page, path: string) {
  await page.goto(path);
  // Tunggu hidrasi (footer baru muncul setelah efek jalan).
  await expect(page.getByText("Developed by Niniworks").first()).toBeAttached();
}

const calls = (page: Page) =>
  page.evaluate(() => (window as unknown as { __calls?: unknown[][] }).__calls ?? []);
const names = async (page: Page) => (await calls(page)).map((c) => c[0]);

const password = (page: Page, label = "Password") => page.getByLabel(label, { exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const alert = (page: Page) => page.locator("main [role=alert]");

async function fillLogin(page: Page, sandi = "rahasia123") {
  await page.getByLabel("Email atau username").fill("owner@contoh.id");
  await password(page).fill(sandi);
}

/** Salin-tempel sungguhan lewat keyboard. */
async function paste(page: Page, text: string, target: ReturnType<Page["getByLabel"]>) {
  await page.evaluate((value) => {
    const source = Object.assign(document.createElement("input"), { id: "salin", value });
    document.body.append(source);
    source.select();
  }, text);
  await page.keyboard.press("ControlOrMeta+C");
  await page.evaluate(() => document.getElementById("salin")!.remove());
  await target.focus();
  await page.keyboard.press("ControlOrMeta+V");
}

async function toStep3(page: Page, otp: string) {
  await open(page, "/lupa-password/");
  await page.getByLabel("Email atau username").fill("owner@contoh.id");
  await button(page, "Kirim kode").click();
  await expect(page.getByText("Kalau akunnya terdaftar, kode sudah dikirim.")).toBeVisible();
  await page.getByLabel("Kode OTP").fill(otp);
  await button(page, "Lanjut").click();
  await expect(password(page, "Password baru")).toBeVisible();
}

test("klik ganda Masuk hanya memanggil login sekali", async ({ page }) => {
  await open(page, "/login/");
  await fillLogin(page, "salah123");
  await button(page, "Masuk").dblclick();
  await expect(alert(page)).toContainText("Username/email atau password salah.");
  expect(await names(page)).toEqual(["login"]);

  // Dua kirim dalam satu tugas, sebelum tombol sempat dinonaktifkan.
  await page.locator("main form").evaluate((form: HTMLFormElement) => {
    form.requestSubmit();
    form.requestSubmit();
  });
  await expect(button(page, "Masuk")).toBeEnabled();
  expect(await names(page)).toEqual(["login", "login"]);
});

test("Enter mengirim form", async ({ page }) => {
  await open(page, "/login/");
  await fillLogin(page);
  await password(page).press("Enter");
  await expect.poll(() => names(page)).toEqual(["login"]);
  expect((await calls(page))[0]).toEqual(["login", "owner@contoh.id", "rahasia123"]);
});

test("setelah masuk kembali ke halaman tujuan, alamat luar diabaikan", async ({ page }) => {
  const jahat = ["//jahat.id", "/..//jahat.id", "/.//jahat.id/x", "/%2e%2e//jahat.id", "/a/..//jahat.id", "/..\\/jahat.id"];
  for (const [next, path] of [["/data/", "/data/"], ...jahat.map((bad) => [bad, "/"])]) {
    await open(page, `/login/?next=${encodeURIComponent(next)}`);
    await fillLogin(page);
    await password(page).press("Enter");
    await expect.poll(() => new URL(page.url()).pathname).toBe(path);
    expect(new URL(page.url()).hostname).toBe("127.0.0.1");
  }
});

test("isian email tetap ada setelah gagal", async ({ page }) => {
  await open(page, "/login/");
  await fillLogin(page, "salah123");
  await button(page, "Masuk").click();
  await expect(alert(page)).toBeVisible();
  await expect(page.getByLabel("Email atau username")).toHaveValue("owner@contoh.id");
  await expect(password(page)).toHaveValue("salah123");
});

test("lupa password: identifier → OTP → password baru", async ({ page }) => {
  await toStep3(page, "123456");
  await password(page, "Password baru").fill("sandibaru1");
  await password(page, "Ulangi password baru").fill("sandibaru2");
  await button(page, "Simpan password").click();
  await expect(alert(page)).toHaveText("Konfirmasi password tidak sama.");
  await password(page, "Ulangi password baru").fill("sandibaru1");
  await button(page, "Simpan password").click();
  await expect.poll(() => new URL(page.url()).pathname).toBe("/login/");
  expect(await calls(page)).toEqual([
    ["requestReset", "owner@contoh.id"],
    ["checkResetOtp", "owner@contoh.id", "123456"],
    ["resetPassword", "owner@contoh.id", "123456", "sandibaru1"],
  ]);
});

test("kode kedaluwarsa di langkah 3 menampilkan Kirim ulang dan isian password tetap ada", async ({ page }) => {
  await page.clock.install();
  await toStep3(page, "000000");
  await password(page, "Password baru").fill("sandibaru1");
  await password(page, "Ulangi password baru").fill("sandibaru1");
  await button(page, "Simpan password").click();
  await expect(alert(page)).toContainText("Kode sudah kedaluwarsa.");
  const resend = page.getByRole("button", { name: /^Kirim ulang/ });
  await expect(resend).toBeVisible();
  await expect(password(page, "Password baru")).toHaveValue("sandibaru1");
  await expect(password(page, "Ulangi password baru")).toHaveValue("sandibaru1");

  // Kode baru: kembali ke isian OTP, lalu password yang sudah diketik masih ada.
  await page.clock.fastForward(61_000);
  await resend.click();
  await page.getByLabel("Kode OTP").fill("123456");
  await button(page, "Lanjut").click();
  await expect(password(page, "Password baru")).toHaveValue("sandibaru1");
  await expect(password(page, "Ulangi password baru")).toHaveValue("sandibaru1");
  expect((await names(page)).filter((n) => n === "requestReset")).toHaveLength(2);
});

test("kirim ulang punya hitung mundur 60 detik", async ({ page }) => {
  await page.clock.install();
  await open(page, "/lupa-password/");
  await page.getByLabel("Email atau username").fill("owner@contoh.id");
  await button(page, "Kirim kode").click();
  const resend = page.getByRole("button", { name: /^Kirim ulang/ });
  await expect(resend).toBeDisabled();
  await expect(resend).toHaveText(/\((60|59)\)/);
  await page.clock.fastForward(30_000);
  await expect(resend).toHaveText(/\((30|29|28)\)/);
  await page.clock.fastForward(31_000);
  await expect(resend).toBeEnabled();
  await expect(resend).toHaveText("Kirim ulang kode");
  await resend.click();
  await expect(resend).toBeDisabled();
  expect(await names(page)).toEqual(["requestReset", "requestReset"]);
});

test("menempel OTP berspasi mengisi 6 angka", async ({ page }) => {
  await open(page, "/lupa-password/");
  await page.getByLabel("Email atau username").fill("owner@contoh.id");
  await button(page, "Kirim kode").click();
  await expect(page.getByText("Mode demo")).toBeVisible();
  const otp = page.getByLabel("Kode OTP");
  await expect(otp).toHaveAttribute("autocomplete", "one-time-code");
  await expect(otp).toHaveAttribute("inputmode", "numeric");
  await paste(page, " 12 34-56 ", otp);
  await expect(otp).toHaveValue("123456");
  await button(page, "Lanjut").click();
  await expect(password(page, "Password baru")).toBeVisible();
  expect((await calls(page)).at(-1)).toEqual(["checkResetOtp", "owner@contoh.id", "123456"]);
});

test("tiap isian password punya tombol mata sendiri", async ({ page }) => {
  await open(page, "/register/");
  const first = password(page);
  const second = password(page, "Ulangi password");
  await first.fill("rahasia123");
  await second.fill("rahasia123");
  await expect(first).toHaveAttribute("type", "password");
  await expect(second).toHaveAttribute("type", "password");
  const eyes = page.getByRole("button", { name: /password$/ });
  await expect(eyes).toHaveCount(2);
  await eyes.first().click();
  await expect(first).toHaveAttribute("type", "text");
  await expect(second).toHaveAttribute("type", "password");
  await expect(eyes.first()).toHaveAccessibleName("Sembunyikan password");
  await expect(eyes.last()).toHaveAccessibleName("Tampilkan password");
  await eyes.first().click();
  await expect(first).toHaveAttribute("type", "password");
  await expect(first).toHaveValue("rahasia123");
  expect(await names(page)).toEqual([]);
});

test("daftar: wajib setuju syarat, lalu verifikasi OTP", async ({ page }) => {
  await open(page, "/register/");
  await page.getByLabel("Nama").fill("Owner Baru");
  await page.getByLabel("Email").fill(" Owner@Toko.ID ");
  await password(page).fill("rahasia123");
  await password(page, "Ulangi password").fill("rahasia123");
  await button(page, "Daftar").click();
  await expect(alert(page)).toHaveText("Setujui syarat dan ketentuan dulu.");
  expect(await names(page)).toEqual([]);

  await page.getByRole("checkbox").check();
  await button(page, "Daftar").click();
  await page.getByLabel("Kode OTP").fill("123456");
  await button(page, "Verifikasi").click();
  await expect.poll(() => new URL(page.url()).pathname).toBe("/login/");
  expect(await calls(page)).toEqual([
    ["register", { name: "Owner Baru", email: "owner@toko.id", password: "rahasia123" }],
    ["verifyEmail", "owner@toko.id", "123456"],
  ]);
});

test("login akun belum diverifikasi diarahkan ke isian OTP", async ({ page }) => {
  await open(page, "/login/");
  await page.getByLabel("Email atau username").fill("baru@contoh.id");
  await password(page).fill("rahasia123");
  await password(page).press("Enter");
  await page.getByLabel("Kode OTP").fill("123456");
  await button(page, "Verifikasi").click();
  await expect(page.getByText("Email terverifikasi. Silakan masuk.")).toBeVisible();
  expect(await names(page)).toEqual(["login", "resendVerification", "verifyEmail"]);
});

test("buat password dari link: token diteruskan, link rusak ditolak", async ({ page }) => {
  await open(page, "/buat-password/#token=abc123");
  await password(page, "Password baru").fill("pendek");
  await password(page, "Ulangi password baru").fill("pendek");
  await button(page, "Simpan password").click();
  await expect(alert(page)).toHaveText("Password minimal 8 karakter.");
  await password(page, "Password baru").fill("rahasia123");
  await password(page, "Ulangi password baru").fill("rahasia123");
  await button(page, "Simpan password").click();
  await expect.poll(() => new URL(page.url()).pathname).toBe("/login/");
  expect(await calls(page)).toEqual([["setPasswordByToken", "abc123", "rahasia123"]]);

  await open(page, "/buat-password/#token=");
  await expect(alert(page)).toContainText("Link tidak valid.");
  await expect(page.locator("main input")).toHaveCount(0);
});

test("ganti password dari menu akun meminta password lama", async ({ page }) => {
  await open(page, "/");
  await page.getByRole("button", { name: "Menu akun" }).click();
  await page.getByText("Ganti password", { exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Password lama", { exact: true }).fill("lama12345");
  await dialog.getByLabel("Password baru", { exact: true }).fill("rahasia123");
  await dialog.getByLabel("Ulangi password baru", { exact: true }).fill("rahasia123");
  await expect(dialog.getByRole("button", { name: /password$/ })).toHaveCount(4); // 3 mata + simpan
  await dialog.getByRole("button", { name: "Simpan password" }).click();
  await expect(dialog).toBeHidden();
  expect(await calls(page)).toEqual([["changePassword", "lama12345", "rahasia123"]]);
});

test("tidak ada kotak pesan sebelum ada kesalahan", async ({ page }) => {
  for (const path of ["/login/", "/register/", "/lupa-password/", "/buat-password/"]) {
    await open(page, path);
    await expect(alert(page), path).toHaveCount(0);
  }
});

test("akun ditahan menampilkan sisa waktu yang berjalan", async ({ page }) => {
  await page.clock.install();
  await open(page, "/login/");
  await page.getByLabel("Email atau username").fill("kunci@contoh.id");
  await password(page).fill("rahasia123");
  await password(page).press("Enter");
  await page.clock.fastForward(500);
  await expect(alert(page)).toContainText(/Terlalu banyak percobaan\. Coba lagi dalam 1 menit (30|29) detik\./);
  await page.clock.fastForward(60_000);
  await expect(alert(page)).toContainText(/Coba lagi dalam 0 menit (30|29|28) detik\./);
  await page.clock.fastForward(31_000);
  await expect(alert(page)).toHaveText("Terlalu banyak percobaan.");
});

/** Tahan perpindahan ke /login supaya layar tetap terpasang setelah berhasil (onSuccess lambat). */
const stallLogin = (page: Page) => page.route((url) => url.pathname.startsWith("/login"), () => {});

/** Klik paksa dan kirim ulang form, lalu beri waktu panggilan palsu (300ms) untuk tercatat. */
async function pressAgain(page: Page) {
  await page.locator("main form button[type=submit]").click({ force: true });
  await page.locator("main form").evaluate((form: HTMLFormElement) => form.requestSubmit());
  await page.waitForTimeout(600);
}

test("setelah login berhasil, ketukan kedua tidak memanggil lagi", async ({ page }) => {
  // next=/login/ membuat onSuccess tidak meninggalkan layar ini.
  await open(page, "/login/?next=%2Flogin%2F");
  await fillLogin(page);
  await button(page, "Masuk").click();
  await expect(page.locator("[data-toast]").filter({ hasText: "Login demo berhasil" })).toBeVisible();
  await pressAgain(page);
  expect(await names(page)).toEqual(["login"]);
});

test("setelah password tersimpan dari link, tidak bisa dikirim lagi", async ({ page }) => {
  await stallLogin(page);
  await open(page, "/buat-password/#token=abc123");
  await password(page, "Password baru").fill("rahasia123");
  await password(page, "Ulangi password baru").fill("rahasia123");
  await page.locator("main form button[type=submit]").click();
  await expect(page.locator("[data-toast]").filter({ hasText: "Password tersimpan" })).toBeVisible();
  await pressAgain(page);
  expect(await names(page)).toEqual(["setPasswordByToken"]);
});

test("setelah reset password berhasil, tidak bisa dikirim lagi", async ({ page }) => {
  await stallLogin(page);
  await toStep3(page, "123456");
  await password(page, "Password baru").fill("sandibaru1");
  await password(page, "Ulangi password baru").fill("sandibaru1");
  await page.locator("main form button[type=submit]").click();
  await expect(page.locator("[data-toast]").filter({ hasText: "Password diganti" })).toBeVisible();
  await pressAgain(page);
  expect((await names(page)).filter((n) => n === "resetPassword")).toHaveLength(1);
});

async function register(page: Page, email: string) {
  await page.getByLabel("Nama").fill("Owner Baru");
  await page.getByLabel("Email").fill(email);
  await password(page).fill("rahasia123");
  await password(page, "Ulangi password").fill("rahasia123");
  await page.getByRole("checkbox").check();
  await button(page, "Daftar").click();
}

test("setelah verifikasi daftar berhasil, kode tidak bisa dikirim lagi", async ({ page }) => {
  await stallLogin(page);
  await open(page, "/register/");
  await register(page, "owner@toko.id");
  await page.getByLabel("Kode OTP").fill("123456");
  await button(page, "Verifikasi").click();
  await expect(page.locator("[data-toast]").filter({ hasText: "Akun aktif" })).toBeVisible();
  await pressAgain(page);
  expect(await names(page)).toEqual(["register", "verifyEmail"]);
});

test("kembali dari isian OTP daftar: isian tetap ada dan bisa dikirim lagi", async ({ page }) => {
  await open(page, "/register/");
  await register(page, "owner@toko.id");
  await expect(page.getByLabel("Kode OTP")).toBeVisible();
  await button(page, "Kembali").click();
  await expect(page.getByLabel("Email")).toHaveValue("owner@toko.id");
  await button(page, "Daftar").click();
  await expect(page.getByLabel("Kode OTP")).toBeVisible();
  expect(await names(page)).toEqual(["register", "register"]);
});

test("kirim kode verifikasi gagal: tidak mengaku terkirim, bisa kembali", async ({ page }) => {
  await open(page, "/login/");
  await page.getByLabel("Email atau username").fill("baru-gagal@contoh.id");
  await password(page).fill("rahasia123");
  await password(page).press("Enter");
  await expect(alert(page)).toHaveText("Email gagal dikirim.");
  await expect(page.getByText(/yang dikirim ke email/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Kirim ulang kode" })).toBeEnabled();
  await button(page, "Kembali").click();
  await expect(page.getByLabel("Email atau username")).toHaveValue("baru-gagal@contoh.id");
});

test("LOCKED di layar selain login juga menampilkan sisa waktu", async ({ page }) => {
  await open(page, "/lupa-password/");
  await page.getByLabel("Email atau username").fill("kunci@contoh.id");
  await button(page, "Kirim kode").click();
  await expect(alert(page)).toContainText(/Terlalu banyak percobaan\. Coba lagi dalam 1 menit (30|29) detik\./);
});

test("tombol Google hanya memanggil sekali selama masih berjalan", async ({ page }) => {
  await open(page, "/login/");
  await button(page, "Masuk dengan Google").evaluate((b: HTMLButtonElement) => {
    b.click();
    b.click();
  });
  await page.waitForTimeout(600);
  expect(await names(page)).toEqual(["google"]);
  await expect(button(page, "Masuk dengan Google")).toBeEnabled();
});

test("token di fragmen dibuang dari alamat setelah dibaca, tetap dipakai saat menyimpan", async ({ page }) => {
  await open(page, "/buat-password/#token=abc123");
  await expect.poll(() => new URL(page.url()).hash).toBe("");
  await password(page, "Password baru").fill("rahasia123");
  await password(page, "Ulangi password baru").fill("rahasia123");
  await button(page, "Simpan password").click();
  await expect.poll(() => names(page)).toEqual(["setPasswordByToken"]);
  expect((await calls(page))[0][1]).toBe("abc123");
});

test("pesan syarat tertaut ke kotak centang", async ({ page }) => {
  await open(page, "/register/");
  await button(page, "Daftar").click();
  const box = page.getByRole("checkbox");
  await expect(box).toHaveAttribute("aria-invalid", "true");
  await expect(box).toHaveAccessibleDescription("Setujui syarat dan ketentuan dulu.");
});

test("garis kertas mengikuti variabel tinta", async ({ page }) => {
  await open(page, "/login/");
  const panel = page.getByText("Kerja beres,").locator("../..");
  const image = () => panel.evaluate((el) => getComputedStyle(el).backgroundImage);
  const before = await image();
  // nini-ignore: uji bahwa halaman mengikuti penggantian variabel warna
  await page.evaluate(() => document.documentElement.style.setProperty("--nw-ink", "#ff0000"));
  expect(await image()).not.toBe(before);
});

test("lupa password langkah 2: Kembali ke langkah 1 untuk membetulkan isian", async ({ page }) => {
  await open(page, "/lupa-password/");
  await page.getByLabel("Email atau username").fill("salah@contoh.id");
  await button(page, "Kirim kode").click();
  await expect(page.getByLabel("Kode OTP")).toBeVisible();
  await button(page, "Kembali").click();
  const ident = page.getByLabel("Email atau username");
  await expect(ident).toHaveValue("salah@contoh.id");
  await ident.fill("owner@contoh.id");
  await button(page, "Kirim kode").click();
  await expect(page.getByLabel("Kode OTP")).toBeVisible();
  expect(await calls(page)).toEqual([
    ["requestReset", "salah@contoh.id"],
    ["requestReset", "owner@contoh.id"],
  ]);
});

test("lupa password ditahan: kode yang sudah terkirim tetap bisa dipakai", async ({ page }) => {
  await open(page, "/lupa-password/");
  await page.getByLabel("Email atau username").fill("kunci@contoh.id");
  await button(page, "Kirim kode").click();
  await expect(alert(page)).toContainText("Terlalu banyak percobaan");
  await button(page, "Saya sudah menerima kode").click();
  await page.getByLabel("Kode OTP").fill("123456");
  await button(page, "Lanjut").click();
  await expect(password(page, "Password baru")).toBeVisible();
  // Kirim ulang menunggu sisa waktu tahanan, bukan 60 detik baru.
  expect(await names(page)).toEqual(["requestReset", "checkResetOtp"]);
});

test("Back dari bfcache sesudah berhasil: tombol tidak terkunci lagi", async ({ page }) => {
  // next=/login/ membuat onSuccess tidak meninggalkan layar ini; pageshow persisted = pulih dari bfcache.
  await open(page, "/login/?next=%2Flogin%2F");
  await fillLogin(page);
  await button(page, "Masuk").click();
  await expect(page.locator("[data-toast]").filter({ hasText: "Login demo berhasil" })).toBeVisible();
  await expect(button(page, "Masuk")).toBeDisabled();
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await expect(button(page, "Masuk")).toBeEnabled();
});

test("daftar: syarat dan privasi tertaut ke halaman templat yang memperingatkan", async ({ page, context }) => {
  await open(page, "/register/");
  for (const [name, path, heading] of [
    ["syarat dan ketentuan", "/syarat", "Syarat dan ketentuan"],
    ["kebijakan privasi", "/privasi", "Kebijakan privasi"],
  ]) {
    const link = page.getByRole("link", { name, exact: true });
    await expect(link).toHaveAttribute("target", "_blank");
    const [tab] = await Promise.all([context.waitForEvent("page"), link.click()]);
    await tab.waitForLoadState();
    expect(new URL(tab.url()).pathname.replace(/\/$/, "")).toBe(path);
    await expect(tab.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expect(tab.getByRole("note")).toContainText("Templat belum diisi");
    await tab.setViewportSize({ width: 320, height: 568 });
    expect(await tab.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await tab.close();
  }
  // Mengeklik tautan tidak ikut mencentang kotak.
  await expect(page.getByRole("checkbox")).not.toBeChecked();
});
