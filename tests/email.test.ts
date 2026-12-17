import { describe, it, expect, vi, afterEach } from "vitest";
import { renderEmail, type EmailKind } from "@/ui/niniworks/email/templates";
import { createMailer } from "@/ui/niniworks/email/send";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("renderEmail", () => {
  it("reset-otp memuat kode di html dan text serta menyebut 15 menit", () => {
    const m = renderEmail("reset-otp", { appName: "Toko", otp: "123456" });
    expect(m.html).toContain("123456");
    expect(m.text).toContain("123456");
    expect(m.html).toContain("15 menit");
    expect(m.text).toContain("15 menit");
    expect(m.subject).toContain("Toko");
  });

  it("meng-escape nama dan nilai lain", () => {
    const m = renderEmail("invite", {
      appName: "A&B <b>",
      name: "<img src=x>",
      // nini-ignore: data uji escaping HTML (& dan "), bukan token sungguhan
      url: "https://x.id/buat-password?token=a&b=\"c\"",
      logoUrl: "https://x.id/l.png\" onerror=\"1",
    });
    expect(m.html).not.toContain("<img src=x>");
    expect(m.html).toContain("&lt;img src=x&gt;");
    expect(m.html).not.toContain("<b>");
    expect(m.html).not.toContain('onerror="1');
    expect(m.html).toContain("token=a&amp;b=%22c%22");
  });

  it("tidak merender url berskema javascript:", () => {
    for (const url of ["javascript:alert(1)", " JaVaScript:alert(1)", "data:text/html,x", "//evil.com"]) {
      const m = renderEmail("invite", { appName: "T", url });
      expect(m.html).not.toMatch(/javascript:|data:text|evil\.com/i);
      expect(m.text).not.toMatch(/javascript:|data:text|evil\.com/i);
    }
    const ok = renderEmail("invite", { appName: "T", url: "https://x.id/a" });
    expect(ok.html).toContain("https://x.id/a");
    expect(ok.text).toContain("https://x.id/a");
  });

  it("semua jenis menghasilkan subject, html, text", () => {
    const kinds: EmailKind[] = ["invite", "verify-otp", "reset-otp", "password-changed", "already-registered", "account-disabled", "account-enabled", "notice"];
    for (const k of kinds) {
      const m = renderEmail(k, { appName: "Toko", otp: "654321", url: "https://x.id/a", title: "Judul", body: "Isi" });
      expect(m.subject.length).toBeGreaterThan(0);
      expect(m.html).toContain("Toko");
      expect(m.text.length).toBeGreaterThan(0);
    }
  });
});

describe("createMailer", () => {
  // nini-ignore: data uji isi email, bukan token sungguhan
  const mail = renderEmail("reset-otp", { appName: "Toko", otp: "123456", url: "https://x.id/r?token=SECRETTOKEN" });
  const bad = { sent: false, error: "Email gagal dikirim." };

  it("tanpa SMTP_USER dan bukan development: belum aktif, tanpa log", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    for (const NODE_ENV of ["production", "test", undefined]) {
      const r = await createMailer({ NODE_ENV })("a@b.id", mail);
      expect(r).toEqual({ sent: false, error: "Email belum aktif." });
    }
    expect(log).not.toHaveBeenCalled();
  });

  it("hanya NODE_ENV=development yang mencetak kode di log", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const r = await createMailer({ NODE_ENV: "development" })("a@b.id", mail);
    expect(r.sent).toBe(false);
    expect(log.mock.calls.flat().join(" ")).toContain("123456");
  });

  it("SMTP_HOST kosong dianggap belum diatur", async () => {
    const r = await createMailer({ SMTP_USER: "u@x.id", SMTP_PASS: "p", SMTP_HOST: "" })("a@b.id", mail);
    expect(r).toEqual({ sent: false, error: "Email belum aktif." });
  });

  it("menolak penerima dengan injeksi header", async () => {
    const m = createMailer({ SMTP_HOST: "127.0.0.1", SMTP_PORT: "1", SMTP_USER: "u@x.id", SMTP_PASS: "p" });
    for (const to of ["x@y.id\r\nBcc: evil@x.id", "a@b.id, c@d.id", "<a@b.id>", "a b@c.id", "a@b.id;c@d.id", "tanpa-at", "",
      // Karakter yang bisa mengubah penerima di parser alamat: titik dua (grup), kurung (komentar), NUL, U+0085, non-ASCII.
      "grup:a@b.id", "a(x)@b.id", "a@b.id\u0000", "a@b.id\u0085", "ä@b.id", "a@b@c.id", "a@b_c.id"]) {
      expect(await m(to, mail)).toEqual(bad);
    }
  });

  it("CRLF di subject dan nama dibuang", () => {
    const m = renderEmail("notice", { appName: "T\r\nBcc: x", name: "N\r\nBcc: y", title: "J\r\nBcc: z" });
    expect(m.subject).not.toMatch(/[\r\n]/);
    expect(m.html).not.toMatch(/[\r\n]\s*Bcc/);
    expect(m.html).toContain("Halo N Bcc: y,");
    expect(m.html).toContain('color-scheme');
  });

  it("gagal kirim tidak melempar dan tidak mencatat kode, url, atau password", async () => {
    const out: string[] = [];
    const cap = (...a: unknown[]) => void out.push(a.join(" "));
    vi.spyOn(console, "log").mockImplementation(cap);
    vi.spyOn(console, "error").mockImplementation(cap);
    vi.spyOn(console, "warn").mockImplementation(cap);
    const r = await createMailer({ SMTP_HOST: "127.0.0.1", SMTP_PORT: "1", SMTP_USER: "u@x.id", SMTP_PASS: "RAHASIA" })("a@b.id", mail);
    expect(r).toEqual(bad);
    const all = out.join("\n") + JSON.stringify(r);
    for (const secret of ["123456", "SECRETTOKEN", "RAHASIA", "a@b.id"]) expect(all).not.toContain(secret);
  });
});
