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
      url: "https://x.id/buat-password?token=a&b=\"c\"",
      logoUrl: "https://x.id/l.png\" onerror=\"1",
    });
    expect(m.html).not.toContain("<img src=x>");
    expect(m.html).toContain("&lt;img src=x&gt;");
    expect(m.html).not.toContain("<b>");
    expect(m.html).not.toContain('onerror="1');
    expect(m.html).toContain("&amp;b=&quot;c&quot;");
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
  const mail = renderEmail("reset-otp", { appName: "Toko", otp: "123456" });

  it("produksi tanpa SMTP_USER: belum aktif dan tidak mencetak log", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const r = await createMailer({})("a@b.id", mail);
    expect(r).toEqual({ sent: false, error: "Email belum aktif." });
    expect(log).not.toHaveBeenCalled();
  });

  it("lokal tanpa SMTP_USER: kode tercetak di log", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const r = await createMailer({})("a@b.id", mail);
    expect(r.sent).toBe(false);
    expect(log.mock.calls.flat().join(" ")).toContain("123456");
  });

  it("tidak pernah melempar error saat SMTP gagal", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const r = await createMailer({ SMTP_HOST: "127.0.0.1", SMTP_PORT: "1", SMTP_USER: "u", SMTP_PASS: "p" })("a@b.id", mail);
    expect(r.sent).toBe(false);
    expect(typeof r.error).toBe("string");
    expect(r.error).not.toContain("p@");
  });
});
