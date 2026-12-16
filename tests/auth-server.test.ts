import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryAdapter } from "better-auth/adapters/memory";
import type { BetterAuthPlugin } from "better-auth";
import { getTableConfig } from "drizzle-orm/pg-core";
import * as authSchema from "@/ui/niniworks/auth/server/schema";
import type { Mailer } from "@/ui/niniworks/email/send";
import { createNiniAuth } from "@/ui/niniworks/auth/server/auth";
import { createAccount, createFlows, createPasswordLink, setActive } from "@/ui/niniworks/auth/server/flows";
import { createLimiter } from "@/ui/niniworks/auth/server/limiter";
import { parseIdentifier } from "@/ui/niniworks/auth/server/identity";

const H = () => new Headers();
const WRONG = { ok: false, code: "INVALID", message: "Username/email atau password salah." };

interface Mail {
  to: string;
  subject: string;
  text: string;
}

function setup(o: { allowRegister?: boolean; defaultRole?: string; maxKeys?: number; google?: { clientId: string; clientSecret: string }; plugins?: BetterAuthPlugin[] } = {}) {
  const db = { user: [], session: [], account: [], verification: [] };
  const mails: Mail[] = [];
  const events: { type: string; userId?: string }[] = [];
  const state = { sent: true };
  const mailer: Mailer = async (to, mail) => {
    mails.push({ to, subject: mail.subject, text: mail.text });
    return state.sent ? { sent: true } : { sent: false, error: "Email gagal dikirim." };
  };
  const auth = createNiniAuth({
    database: memoryAdapter(db),
    secret: "test-secret-test-secret-test-secret-123",
    baseURL: "http://localhost:3000",
    appName: "Toko",
    mailer,
    allowRegister: o.allowRegister,
    defaultRole: o.defaultRole ?? (o.allowRegister ? "kasir" : undefined),
    google: o.google,
    maxKeys: o.maxKeys,
    plugins: o.plugins,
    onEvent: (e) => events.push(e),
  });
  const flows = createFlows(auth);

  const otpOf = (m?: Mail) => /Kode: (\d{6})/.exec(m?.text ?? "")?.[1] ?? "";
  const mailsTo = (to: string, subject: string) => mails.filter((m) => m.to === to && m.subject.startsWith(subject));
  const lastOtp = (to: string, subject: string) => otpOf(mailsTo(to, subject).at(-1));

  /** Akun lengkap lewat jalur undangan. */
  async function seed(d: { name?: string; username?: string; email?: string; password: string; role?: string }) {
    const { userId, inviteUrl } = await createAccount(auth, { name: d.name ?? "Budi", username: d.username, email: d.email, role: d.role ?? "owner" });
    const token = tokenOf(inviteUrl);
    expect(await flows.setPasswordByToken(token, d.password, H())).toEqual({ ok: true });
    return userId;
  }
  async function cookieFor(email: string, password: string) {
    const r = await auth.api.signInEmail({ body: { email, password }, returnHeaders: true });
    return new Headers({ cookie: r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") });
  }
  return { auth, flows, db, mails, events, state, mailsTo, lastOtp, seed, cookieFor };
}

/** Token ada di fragmen (#token=...), bukan query, supaya tidak masuk log akses server. */
const tokenOf = (url: string) => new URLSearchParams(new URL(url).hash.slice(1)).get("token") ?? "";

const advance = (ms: number) => vi.setSystemTime(Date.now() + ms);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
});
afterEach(() => vi.useRealTimers());

describe("limiter", () => {
  it("menahan percobaan ke-6 dan melepas sesudah 15 menit", () => {
    let t = 0;
    const l = createLimiter({ max: 5, windowMs: 15 * 60_000, now: () => t });
    for (let i = 0; i < 5; i++) expect(l.take("k").ok).toBe(true);
    const sixth = l.take("k");
    expect(sixth.ok).toBe(false);
    expect(sixth.retryAfterSec).toBe(900);
    t = 15 * 60_000 - 1;
    expect(l.take("k").ok).toBe(false);
    t = 15 * 60_000;
    expect(l.take("k").ok).toBe(true);
  });
  it("kunci berbeda terpisah dan reset membersihkan", () => {
    const l = createLimiter({ max: 1, windowMs: 1000, now: () => 0 });
    expect(l.take("a").ok).toBe(true);
    expect(l.take("b").ok).toBe(true);
    expect(l.take("a").ok).toBe(false);
    l.reset("a");
    expect(l.take("a").ok).toBe(true);
  });
});

describe("login", () => {
  it("password salah dan akun tak ada: hasil identik", async () => {
    const s = setup();
    await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    const wrong = await s.flows.login("owner@toko.id", "salahsalah", H());
    const none = await s.flows.login("tidakada@toko.id", "salahsalah", H());
    const noneUser = await s.flows.login("tidakada", "salahsalah", H());
    expect(wrong).toEqual(WRONG);
    expect(none).toEqual(WRONG);
    expect(noneUser).toEqual(WRONG);
  });

  it("berhasil dengan email atau username, huruf besar dan spasi diabaikan", async () => {
    const s = setup();
    await s.seed({ username: "kasir.satu", email: "owner@toko.id", password: "rahasia123" });
    expect(await s.flows.login(" Owner@Toko.ID ", "rahasia123", H())).toEqual({ ok: true });
    expect(await s.flows.login("Kasir.Satu", "rahasia123", H())).toEqual({ ok: true });
  });

  it(" Owner@Toko.ID  dan owner@toko.id berbagi hitungan batas", async () => {
    const s = setup();
    await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    for (let i = 0; i < 3; i++) await s.flows.login(" Owner@Toko.ID ", "salahsalah", H());
    for (let i = 0; i < 2; i++) await s.flows.login("owner@toko.id", "salahsalah", H());
    const locked = await s.flows.login("owner@toko.id", "rahasia123", H());
    expect(locked).toMatchObject({ ok: false, code: "LOCKED", retryAfterSec: 900 });
    // pesan tanpa durasi; layar menambahkan sisa waktunya sendiri
    expect((locked as { message: string }).message).not.toMatch(/\d/);
    advance(15 * 60_000);
    expect(await s.flows.login("owner@toko.id", "rahasia123", H())).toEqual({ ok: true });
  });

  it("batas juga berlaku untuk akun yang tidak ada, dengan hasil sama", async () => {
    const s = setup();
    await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    const out = async (id: string) => {
      for (let i = 0; i < 5; i++) await s.flows.login(id, "salahsalah", H());
      return s.flows.login(id, "salahsalah", H());
    };
    expect(await out("tidakada@toko.id")).toEqual(await out("owner@toko.id"));
  });

  it("akun nonaktif: password salah INVALID, password benar INACTIVE", async () => {
    const s = setup();
    const id = await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    await setActive(s.auth, id, false);
    expect(await s.flows.login("owner@toko.id", "salahsalah", H())).toEqual(WRONG);
    expect(await s.flows.login("owner@toko.id", "rahasia123", H())).toMatchObject({ ok: false, code: "INACTIVE" });
  });

  it("menonaktifkan akun mengeluarkan sesi dan mengirim email; mengaktifkan lagi mengirim email", async () => {
    const s = setup();
    const id = await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    const cookie = await s.cookieFor("owner@toko.id", "rahasia123");
    expect(await s.auth.api.getSession({ headers: cookie })).not.toBeNull();
    await setActive(s.auth, id, false);
    expect(await s.auth.api.getSession({ headers: cookie })).toBeNull();
    // jaring pengaman: sesi baru dari jalur mana pun ditolak
    await expect(s.auth.api.signInEmail({ body: { email: "owner@toko.id", password: "rahasia123" } })).rejects.toBeTruthy();
    expect(s.mailsTo("owner@toko.id", "Akun Toko dinonaktifkan")).toHaveLength(1);
    await setActive(s.auth, id, true);
    expect(s.mailsTo("owner@toko.id", "Akun Toko diaktifkan")).toHaveLength(1);
    expect(await s.flows.login("owner@toko.id", "rahasia123", H())).toEqual({ ok: true });
  });
});

describe("lupa password", () => {
  const SUBJ = "Kode reset password";

  it("akun ada, tak ada, tanpa email, dan SMTP gagal: hasil identik", async () => {
    const s = setup();
    await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    await s.seed({ username: "kasir", password: "rahasia123" });
    const ok = await s.flows.requestReset("owner@toko.id", H());
    const none = await s.flows.requestReset("tidakada@toko.id", H());
    const noneUser = await s.flows.requestReset("tidakada", H());
    const noEmail = await s.flows.requestReset("kasir", H());
    s.state.sent = false;
    await s.seed({ email: "lain@toko.id", password: "rahasia123" });
    const smtpDown = await s.flows.requestReset("lain@toko.id", H());
    await s.flows.idle();
    for (const r of [ok, none, noneUser, noEmail, smtpDown]) expect(r).toEqual({ ok: true });
    // hanya akun beremail yang dikirimi; tidak pernah ke alamat internal
    expect(s.mails.some((m) => m.to.endsWith("internal.invalid"))).toBe(false);
    expect(s.mailsTo("owner@toko.id", SUBJ)).toHaveLength(1);
    expect(s.mails.filter((m) => m.to === "tidakada@toko.id")).toHaveLength(0);
  });

  it("batas kirim ulang sama untuk akun ada dan tak ada", async () => {
    const s = setup();
    await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    const a = await s.flows.requestReset("owner@toko.id", H());
    const b = await s.flows.requestReset("tidakada@toko.id", H());
    expect(a).toEqual(b);
    expect(await s.flows.requestReset("owner@toko.id", H())).toEqual(await s.flows.requestReset("tidakada@toko.id", H()));
  });

  it("kirim ulang sebelum 60 detik tidak mengirim; maksimal 3 per 15 menit", async () => {
    const s = setup();
    await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    expect(await s.flows.requestReset("owner@toko.id", H())).toEqual({ ok: true });
    advance(30_000);
    const early = await s.flows.requestReset("owner@toko.id", H());
    expect(early).toMatchObject({ ok: false, code: "LOCKED", retryAfterSec: 30 });
    expect((early as { message: string }).message).not.toMatch(/\d/);
    await s.flows.idle();
    expect(s.mailsTo("owner@toko.id", SUBJ)).toHaveLength(1);

    advance(31_000);
    expect(await s.flows.requestReset("owner@toko.id", H())).toEqual({ ok: true });
    advance(61_000);
    expect(await s.flows.requestReset("owner@toko.id", H())).toEqual({ ok: true });
    advance(61_000);
    expect(await s.flows.requestReset("owner@toko.id", H())).toMatchObject({ ok: false, code: "LOCKED" });
    await s.flows.idle();
    expect(s.mailsTo("owner@toko.id", SUBJ)).toHaveLength(3);
    advance(15 * 60_000);
    expect(await s.flows.requestReset("owner@toko.id", H())).toEqual({ ok: true });
  });

  it("alur penuh: kode, password baru, sesi lama keluar, email pemberitahuan, kode sekali pakai", async () => {
    const s = setup();
    await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    const old = await s.cookieFor("owner@toko.id", "rahasia123");
    await s.flows.requestReset(" Owner@Toko.ID ", H());
    await s.flows.idle();
    const otp = s.lastOtp("owner@toko.id", SUBJ);
    expect(otp).toMatch(/^\d{6}$/);
    expect(await s.flows.checkResetOtp("owner@toko.id", otp, H())).toEqual({ ok: true });
    // memeriksa kode tidak menghabiskannya
    expect(await s.flows.resetPassword("owner@toko.id", otp, "pendek", H())).toMatchObject({ ok: false, code: "INVALID" });
    expect(await s.flows.resetPassword("owner@toko.id", otp, "passwordbaru1", H())).toEqual({ ok: true });
    await s.flows.idle();
    expect(await s.auth.api.getSession({ headers: old })).toBeNull();
    expect(s.mailsTo("owner@toko.id", "Password Toko berubah")).toHaveLength(1);
    expect(await s.flows.login("owner@toko.id", "rahasia123", H())).toEqual(WRONG);
    expect(await s.flows.login("owner@toko.id", "passwordbaru1", H())).toEqual({ ok: true });
    expect(await s.flows.resetPassword("owner@toko.id", otp, "passwordlagi1", H())).toMatchObject({ ok: false });
    expect(await s.flows.checkResetOtp("owner@toko.id", otp, H())).toMatchObject({ ok: false });
  });

  it("salah 5 kali lalu kode benar ditolak", async () => {
    const s = setup();
    await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    await s.flows.requestReset("owner@toko.id", H());
    await s.flows.idle();
    const otp = s.lastOtp("owner@toko.id", SUBJ);
    const wrong = otp === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) {
      expect(await s.flows.checkResetOtp("owner@toko.id", wrong, H())).toMatchObject({ ok: false, code: "INVALID" });
    }
    expect(await s.flows.checkResetOtp("owner@toko.id", otp, H())).toMatchObject({ ok: false });
    expect(await s.flows.resetPassword("owner@toko.id", otp, "passwordbaru1", H())).toMatchObject({ ok: false });
    expect(await s.flows.login("owner@toko.id", "passwordbaru1", H())).toEqual(WRONG);
  });

  it("kode lama ditolak sesudah kirim ulang", async () => {
    const s = setup();
    await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    await s.flows.requestReset("owner@toko.id", H());
    await s.flows.idle();
    const first = s.lastOtp("owner@toko.id", SUBJ);
    advance(61_000);
    await s.flows.requestReset("owner@toko.id", H());
    await s.flows.idle();
    const second = s.lastOtp("owner@toko.id", SUBJ);
    if (first !== second) {
      expect(await s.flows.checkResetOtp("owner@toko.id", first, H())).toMatchObject({ ok: false });
    }
    expect(await s.flows.checkResetOtp("owner@toko.id", second, H())).toEqual({ ok: true });
  });

  it("kode kedaluwarsa sesudah 15 menit", async () => {
    const s = setup();
    await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    await s.flows.requestReset("owner@toko.id", H());
    await s.flows.idle();
    const otp = s.lastOtp("owner@toko.id", SUBJ);
    advance(15 * 60_000 + 1000);
    expect(await s.flows.checkResetOtp("owner@toko.id", otp, H())).toMatchObject({ ok: false, code: "EXPIRED" });
    // Better Auth membuang kode kedaluwarsa setelah dilaporkan; yang penting tetap ditolak.
    expect(await s.flows.resetPassword("owner@toko.id", otp, "passwordbaru1", H())).toMatchObject({ ok: false });
    expect(await s.flows.login("owner@toko.id", "passwordbaru1", H())).toEqual(WRONG);
  });

  it("akun yang tak ada: kode salah dan kedaluwarsa berperilaku sama dengan akun yang ada", async () => {
    const s = setup();
    await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    await s.flows.requestReset("owner@toko.id", H());
    await s.flows.requestReset("hantu@toko.id", H());
    await s.flows.idle();
    const wrongA = await s.flows.checkResetOtp("owner@toko.id", "000001", H());
    const wrongB = await s.flows.checkResetOtp("hantu@toko.id", "000001", H());
    expect(wrongA).toEqual(wrongB);
    advance(15 * 60_000 + 1000);
    // Pembersihan kode kedaluwarsa milik Better Auth berlaku untuk semua isian, bukan hanya akun yang ada.
    const first = [await s.flows.checkResetOtp("owner@toko.id", "000001", H()), await s.flows.checkResetOtp("hantu@toko.id", "000001", H())];
    for (const r of first) expect(["EXPIRED", "INVALID"]).toContain((r as { code: string }).code);
    expect(await s.flows.checkResetOtp("owner@toko.id", "000001", H())).toEqual(await s.flows.checkResetOtp("hantu@toko.id", "000001", H()));
  });

  it("memakai username untuk akun beremail", async () => {
    const s = setup();
    await s.seed({ username: "budi", email: "budi@toko.id", password: "rahasia123" });
    await s.flows.requestReset("Budi", H());
    await s.flows.idle();
    const otp = s.lastOtp("budi@toko.id", SUBJ);
    expect(await s.flows.resetPassword("budi", otp, "passwordbaru1", H())).toEqual({ ok: true });
    expect(await s.flows.login("budi", "passwordbaru1", H())).toEqual({ ok: true });
  });

  it("alamat dengan karakter berbahaya tidak pernah sampai ke mailer", async () => {
    const s = setup();
    for (const bad of ["a:b@toko.id", "a(b@toko.id", "a\u0000b@toko.id", "a\u0085b@toko.id", "é@toko.id", "a b@toko.id"]) {
      expect(parseIdentifier(bad)).toBeNull();
      expect(await s.flows.requestReset(bad, H())).toEqual({ ok: true });
    }
    await s.flows.idle();
    expect(s.mails).toHaveLength(0);
    await expect(createAccount(s.auth, { name: "X", email: "a:b@toko.id", role: "staff" })).rejects.toThrow();
    await expect(createAccount(s.auth, { name: "X", email: "x@internal.invalid", role: "staff" })).rejects.toThrow();
    expect(s.mails).toHaveLength(0);
  });
});

describe("link password", () => {
  it("berhasil sekali; kedua kali dan sesudah 24 jam EXPIRED", async () => {
    const s = setup();
    const { userId } = await createAccount(s.auth, { name: "Sari", username: "sari", role: "kasir" });
    const first = await createPasswordLink(s.auth, userId);
    const token = tokenOf(first.url);
    expect(first.url.startsWith("http://localhost:3000/buat-password#token=")).toBe(true);
    expect(first.url).not.toContain("?");
    expect(first.expiresAt.getTime() - Date.now()).toBe(24 * 3600_000);
    expect(await s.flows.setPasswordByToken(token, "rahasia123", H())).toEqual({ ok: true });
    expect(await s.flows.setPasswordByToken(token, "lainlagi123", H())).toMatchObject({ ok: false, code: "EXPIRED" });
    expect(await s.flows.login("sari", "rahasia123", H())).toEqual({ ok: true });

    const second = await createPasswordLink(s.auth, userId);
    const t2 = tokenOf(second.url);
    advance(24 * 3600_000 + 1000);
    expect(await s.flows.setPasswordByToken(t2, "rahasia123", H())).toMatchObject({ ok: false, code: "EXPIRED" });
  });

  it("link baru membatalkan yang lama; token salah dan password pendek tidak menghanguskan link", async () => {
    const s = setup();
    const { userId } = await createAccount(s.auth, { name: "Sari", username: "sari", role: "kasir" });
    const a = tokenOf((await createPasswordLink(s.auth, userId)).url);
    const b = tokenOf((await createPasswordLink(s.auth, userId)).url);
    expect(await s.flows.setPasswordByToken(a, "rahasia123", H())).toMatchObject({ code: "EXPIRED" });
    expect(await s.flows.setPasswordByToken(`${userId}.salah`, "rahasia123", H())).toMatchObject({ code: "EXPIRED" });
    expect(await s.flows.setPasswordByToken("sampah", "rahasia123", H())).toMatchObject({ code: "EXPIRED" });
    expect(await s.flows.setPasswordByToken(b, "pendek", H())).toMatchObject({ ok: false, code: "INVALID" });
    expect(await s.flows.setPasswordByToken(b, "rahasia123", H())).toEqual({ ok: true });
  });

  it("reset lewat link: sesi lama keluar dan email password berubah terkirim", async () => {
    const s = setup();
    const id = await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    const cookie = await s.cookieFor("owner@toko.id", "rahasia123");
    const t = tokenOf((await createPasswordLink(s.auth, id)).url);
    expect(await s.flows.setPasswordByToken(t, "passwordbaru1", H())).toEqual({ ok: true });
    await s.flows.idle();
    expect(await s.auth.api.getSession({ headers: cookie })).toBeNull();
    expect(s.mailsTo("owner@toko.id", "Password Toko berubah")).toHaveLength(1);
  });

  it("akun tanpa email memakai alamat internal yang tidak pernah dikirimi", async () => {
    const s = setup();
    const { userId, inviteUrl, emailSent } = await createAccount(s.auth, { name: "Sari", username: "sari", role: "kasir" });
    expect(emailSent).toBeUndefined();
    expect(userId).toBeTruthy();
    expect(inviteUrl).toContain("/buat-password#token=");
    const user = (await s.auth.$context).internalAdapter.findUserById(userId);
    expect((await user)?.email).toBe("sari@internal.invalid");
    expect(s.mails).toHaveLength(0);
  });

  it("undangan dikirim ke email nyata; gagal kirim tidak membatalkan akun", async () => {
    const s = setup();
    s.state.sent = false;
    const { userId, emailSent } = await createAccount(s.auth, { name: "Budi", email: "Budi@Toko.ID", role: "admin" });
    expect(emailSent).toBe(false);
    expect(userId).toBeTruthy();
    expect(s.mailsTo("budi@toko.id", "Undangan akun Toko")).toHaveLength(1);
    expect(s.events.some((e) => e.type === "email_failed")).toBe(true);
    await expect(createAccount(s.auth, { name: "Budi2", email: "budi@toko.id", role: "admin" })).rejects.toThrow();
  });
});

describe("register", () => {
  it("allowRegister false menolak", async () => {
    const s = setup();
    expect(await s.flows.register({ name: "A", email: "a@toko.id", password: "rahasia123" }, H())).toMatchObject({ ok: false });
    expect(s.mails).toHaveLength(0);
  });

  it("email terdaftar memberi hasil sama dengan email baru dan mengirim already-registered", async () => {
    const s = setup({ allowRegister: true });
    await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    const fresh = await s.flows.register({ name: "Baru", email: "baru@toko.id", password: "rahasia123" }, H());
    const dup = await s.flows.register({ name: "Palsu", email: " OWNER@toko.id ", password: "lainlain123" }, H());
    expect(fresh).toEqual({ ok: true });
    expect(dup).toEqual(fresh);
    expect(s.mailsTo("baru@toko.id", "Kode verifikasi")).toHaveLength(1);
    expect(s.mailsTo("owner@toko.id", "Email Anda sudah terdaftar")).toHaveLength(1);
    // akun yang sudah ada tidak berubah
    expect(await s.flows.login("owner@toko.id", "rahasia123", H())).toEqual({ ok: true });
    expect(await s.flows.login("owner@toko.id", "lainlain123", H())).toEqual(WRONG);
  });

  it("SMTP gagal: kedua jalur memberi hasil yang sama dan kegagalan dicatat", async () => {
    const s = setup({ allowRegister: true });
    await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    s.state.sent = false;
    const fresh = await s.flows.register({ name: "Baru", email: "baru@toko.id", password: "rahasia123" }, H());
    const dup = await s.flows.register({ name: "Palsu", email: "owner@toko.id", password: "rahasia123" }, H());
    await s.flows.idle();
    expect(fresh).toEqual({ ok: true });
    expect(dup).toEqual(fresh);
    expect(s.events.filter((e) => e.type === "email_failed")).toHaveLength(2);
  });

  it("kedua jalur membayar biaya hash password yang sama; register(null) tidak melempar", async () => {
    const s = setup({ allowRegister: true });
    await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    const c = await s.auth.$context;
    const spy = vi.spyOn(c.password, "hash");
    await s.flows.register({ name: "Baru", email: "baru@toko.id", password: "rahasia123" }, H());
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockClear();
    await s.flows.register({ name: "Palsu", email: "owner@toko.id", password: "rahasia123" }, H());
    expect(spy).toHaveBeenCalledTimes(1);
    expect(await s.flows.register(null as never, H())).toMatchObject({ ok: false });
  });

  it("verifikasi email tidak membuat sesi; login sebelum verifikasi UNVERIFIED; peran terendah", async () => {
    const s = setup({ allowRegister: true });
    await s.flows.register({ name: "Baru", email: "baru@toko.id", password: "rahasia123" }, H());
    expect(await s.flows.login("baru@toko.id", "salahsalah", H())).toEqual(WRONG);
    expect(await s.flows.login("baru@toko.id", "rahasia123", H())).toMatchObject({ ok: false, code: "UNVERIFIED" });
    const otp = s.lastOtp("baru@toko.id", "Kode verifikasi");
    expect(await s.flows.verifyEmail("baru@toko.id", "000000" === otp ? "111111" : "000000", H())).toMatchObject({ ok: false, code: "INVALID" });
    expect(await s.flows.verifyEmail("baru@toko.id", otp, H())).toEqual({ ok: true });
    expect(s.db.session).toHaveLength(0);
    expect(await s.flows.verifyEmail("baru@toko.id", otp, H())).toMatchObject({ ok: false });
    expect(await s.flows.login("baru@toko.id", "rahasia123", H())).toEqual({ ok: true });
    const user = (await (await s.auth.$context).internalAdapter.findUserByEmail("baru@toko.id", { includeAccounts: false }))?.user as { role?: string };
    expect(user.role).toBe("kasir");
  });

  it("register terbuka wajib menyebut defaultRole (peran terendah di ROLE_RANK)", () => {
    expect(() =>
      createNiniAuth({
        database: memoryAdapter({ user: [], session: [], account: [], verification: [] }),
        secret: "test-secret-test-secret-test-secret-123",
        baseURL: "http://localhost:3000",
        appName: "Toko",
        mailer: async () => ({ sent: true }),
        allowRegister: true,
      }),
    ).toThrow(/defaultRole/);
  });

  it("defaultRole dipakai untuk akun yang mendaftar sendiri", async () => {
    const s = setup({ allowRegister: true, defaultRole: "staf" });
    await s.flows.register({ name: "Baru", email: "baru@toko.id", password: "rahasia123" }, H());
    const user = (await (await s.auth.$context).internalAdapter.findUserByEmail("baru@toko.id", { includeAccounts: false }))?.user as { role?: string };
    expect(user.role).toBe("staf");
  });

  it("kirim ulang verifikasi: jeda 60 detik, 3 per 15 menit, tanpa membocorkan akun", async () => {
    const s = setup({ allowRegister: true });
    await s.flows.register({ name: "Baru", email: "baru@toko.id", password: "rahasia123" }, H());
    expect(await s.flows.resendVerification("baru@toko.id", H())).toMatchObject({ ok: false, code: "LOCKED" });
    advance(61_000);
    expect(await s.flows.resendVerification("baru@toko.id", H())).toEqual({ ok: true });
    expect(await s.flows.resendVerification("hantu@toko.id", H())).toEqual({ ok: true });
    await s.flows.idle();
    expect(s.mailsTo("baru@toko.id", "Kode verifikasi")).toHaveLength(2);
    expect(s.mails.filter((m) => m.to === "hantu@toko.id")).toHaveLength(0);
    // kode lama batal
    const newest = s.lastOtp("baru@toko.id", "Kode verifikasi");
    expect(await s.flows.verifyEmail("baru@toko.id", newest, H())).toEqual({ ok: true });
  });

  it("kirim ulang verifikasi: tak ada, sudah terverifikasi, belum terverifikasi, dan SMTP gagal memberi hasil sama", async () => {
    const s = setup({ allowRegister: true });
    await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    await s.flows.register({ name: "Baru", email: "baru@toko.id", password: "rahasia123" }, H());
    advance(61_000);
    s.state.sent = false;
    const results = [
      await s.flows.resendVerification("hantu@toko.id", H()),
      await s.flows.resendVerification("owner@toko.id", H()),
      await s.flows.resendVerification("baru@toko.id", H()),
    ];
    await s.flows.idle();
    for (const r of results) expect(r).toEqual({ ok: true });
    expect(s.events.some((e) => e.type === "email_failed")).toBe(true);
  });

  it("isian tidak valid ditolak tanpa mengirim", async () => {
    const s = setup({ allowRegister: true });
    for (const email of ["a:b@toko.id", "a(b@toko.id", "nomail", "x@internal.invalid"]) {
      expect(await s.flows.register({ name: "A", email, password: "rahasia123" }, H())).toMatchObject({ ok: false, code: "INVALID" });
    }
    expect(await s.flows.register({ name: "A", email: "a@toko.id", password: "pendek" }, H())).toMatchObject({ ok: false, code: "INVALID" });
    expect(s.mails).toHaveLength(0);
  });
});

describe("ganti password", () => {
  it("meminta password lama, mengeluarkan sesi lain, mengirim email", async () => {
    const s = setup();
    await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    const mine = await s.cookieFor("owner@toko.id", "rahasia123");
    const other = await s.cookieFor("owner@toko.id", "rahasia123");
    expect(await s.flows.changePassword("salahsalah", "passwordbaru1", mine)).toMatchObject({ ok: false, code: "INVALID" });
    expect(await s.flows.changePassword("rahasia123", "pendek", mine)).toMatchObject({ ok: false, code: "INVALID" });
    expect(await s.flows.changePassword("rahasia123", "passwordbaru1", mine)).toEqual({ ok: true });
    await s.flows.idle();
    expect(await s.auth.api.getSession({ headers: other })).toBeNull();
    expect(s.mailsTo("owner@toko.id", "Password Toko berubah")).toHaveLength(1);
    expect(await s.flows.login("owner@toko.id", "passwordbaru1", H())).toEqual({ ok: true });
  });

  it("tanpa sesi ditolak; menebak password lama ditahan", async () => {
    const s = setup();
    await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    expect(await s.flows.changePassword("rahasia123", "passwordbaru1", H())).toMatchObject({ ok: false, code: "EXPIRED" });
    const c = await s.cookieFor("owner@toko.id", "rahasia123");
    for (let i = 0; i < 5; i++) await s.flows.changePassword("salahsalah", "passwordbaru1", c);
    expect(await s.flows.changePassword("rahasia123", "passwordbaru1", c)).toMatchObject({ ok: false, code: "LOCKED" });
  });
});

describe("keamanan", () => {
  it("endpoint HTTP bawaan yang melewati pembatas dimatikan", async () => {
    const s = setup({ allowRegister: true });
    for (const path of ["sign-in/email", "sign-in/username", "sign-up/email", "request-password-reset", "reset-password", "change-password", "email-otp/reset-password", "email-otp/verify-email", "email-otp/send-verification-otp", "email-otp/check-verification-otp", "sign-in/email-otp", "forget-password"]) {
      const res = await s.auth.handler(
        new Request(`http://localhost:3000/api/auth/${path}`, {
          method: "POST",
          headers: { "content-type": "application/json", origin: "http://localhost:3000" },
          body: JSON.stringify({ email: "a@toko.id", password: "rahasia123", name: "A", otp: "123456" }),
        }),
      );
      expect(res.status, path).toBe(404);
    }
  });

  it("kode, password, dan token tidak masuk catatan kejadian maupun log", async () => {
    const logs: string[] = [];
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation((...a: unknown[]) => void logs.push(a.map(String).join(" "))),
    );
    try {
      const s = setup({ allowRegister: true });
      const id = await s.seed({ email: "owner@toko.id", password: "rahasia-unik-123" });
      await s.flows.requestReset("owner@toko.id", H());
      await s.flows.idle();
      const otp = s.lastOtp("owner@toko.id", "Kode reset password");
      await s.flows.resetPassword("owner@toko.id", otp, "passwordbaru-unik-9", H());
      const link = await createPasswordLink(s.auth, id);
      await s.flows.login("owner@toko.id", "salah-unik-777", H());
      const blob = JSON.stringify(s.events) + logs.join("\n");
      for (const secret of [otp, "rahasia-unik-123", "passwordbaru-unik-9", "salah-unik-777", tokenOf(link.url) || "?"]) {
        expect(blob).not.toContain(secret);
      }
    } finally {
      spies.forEach((x) => x.mockRestore());
    }
  });

  it("OTP dan link tersimpan ter-hash, password ter-hash", async () => {
    const s = setup();
    const id = await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    await s.flows.requestReset("owner@toko.id", H());
    await s.flows.idle();
    const otp = s.lastOtp("owner@toko.id", "Kode reset password");
    const link = await createPasswordLink(s.auth, id);
    const token = tokenOf(link.url);
    const dump = JSON.stringify(s.db);
    expect(dump).not.toContain(`"${otp}`);
    expect(dump).not.toContain(`:${otp}`);
    expect(dump).not.toContain(token.slice(token.lastIndexOf(".") + 1));
    expect(dump).not.toContain("rahasia123");
  });

  it("sesi 7 hari, diperpanjang tiap 1 hari", async () => {
    const s = setup();
    const ctx = await s.auth.$context;
    expect(ctx.options.session?.expiresIn).toBe(604800);
    expect(ctx.options.session?.updateAge).toBe(86400);
    expect(ctx.options.emailAndPassword?.minPasswordLength).toBe(8);
  });
});

describe("endpoint HTTP", () => {
  // Daftar eksplisit. Endpoint baru dari Better Auth atau plugin gagal di sini sampai ditinjau.
  const OPEN = ["/error", "/get-session", "/list-sessions", "/ok", "/revoke-other-sessions", "/revoke-session", "/revoke-sessions", "/sign-out"];
  const OPEN_GOOGLE = [...OPEN, "/callback/:id", "/sign-in/social"].sort();

  async function exposed(google: boolean) {
    const s = setup({ google: google ? { clientId: "id", clientSecret: "rahasia" } : undefined });
    const paths = [...new Set(Object.values(s.auth.api as Record<string, { path?: string }>).map((e) => e.path).filter((p): p is string => !!p))];
    const open: string[] = [];
    for (const path of paths) {
      for (const method of ["GET", "POST"]) {
        const res = await s.auth.handler(
          new Request(`http://localhost:3000/api/auth${path.replace(/:\w+/g, "x")}`, {
            method,
            headers: { "content-type": "application/json", origin: "http://localhost:3000" },
            body: method === "POST" ? "{}" : undefined,
          }),
        );
        if (res.status !== 404) {
          open.push(path);
          break;
        }
      }
    }
    return open.sort();
  }

  it("hanya endpoint dalam daftar yang terbuka (tanpa Google)", async () => {
    expect(await exposed(false)).toEqual([...OPEN].sort());
  });
  it("hanya endpoint dalam daftar yang terbuka (dengan Google)", async () => {
    expect(await exposed(true)).toEqual(OPEN_GOOGLE);
  });
  it("is-username-available, verify-password, dan update-user mati", async () => {
    const s = setup();
    for (const p of ["is-username-available", "verify-password", "update-user", "update-session", "link-social", "list-accounts"]) {
      const res = await s.auth.handler(
        new Request(`http://localhost:3000/api/auth/${p}`, {
          method: "POST",
          headers: { "content-type": "application/json", origin: "http://localhost:3000" },
          body: JSON.stringify({ username: "owner", password: "x" }),
        }),
      );
      expect(res.status, p).toBe(404);
    }
  });
});

describe("pembatas: skala", () => {
  it("20 ribu kunci tidak memperlambat take", () => {
    let t = 0;
    const l = createLimiter({ max: 5, windowMs: 900_000, now: () => t });
    const start = performance.now();
    for (let i = 0; i < 20_000; i++) {
      t += 1;
      l.take(`k${i}`);
    }
    expect(performance.now() - start).toBeLessThan(400);
  });
  it("jumlah kunci dibatasi: kunci baru ditahan, kunci lama tetap jalan, lepas sesudah jendela", () => {
    let t = 0;
    const l = createLimiter({ max: 5, windowMs: 1000, now: () => t, maxKeys: 100 });
    for (let i = 0; i < 100; i++) expect(l.take(`k${i}`).ok).toBe(true);
    expect(l.take("baru")).toMatchObject({ ok: false });
    expect(l.take("k0").ok).toBe(true);
    t = 5000;
    expect(l.take("baru").ok).toBe(true);
  });
});

describe("akun tanpa email dan alamat", () => {
  it("akun username-saja diperlakukan sebagai bayangan: tak ada kode asli, bentuk email internal ditolak", async () => {
    const s = setup();
    await s.seed({ username: "kasir", password: "rahasia123" });
    expect(parseIdentifier("kasir@internal.invalid")).toBeNull();
    expect(await s.flows.requestReset("kasir", H())).toEqual({ ok: true });
    expect(JSON.stringify(s.db.verification)).not.toContain("kasir@internal.invalid");
    expect(await s.flows.login("kasir@internal.invalid", "rahasia123", H())).toEqual(WRONG);
    expect(await s.flows.login("kasir", "rahasia123", H())).toEqual({ ok: true });
  });
  it("TLD .invalid ditolak untuk email asli", async () => {
    const s = setup();
    expect(parseIdentifier("a@toko.invalid")).toBeNull();
    await expect(createAccount(s.auth, { name: "X", email: "a@toko.invalid", role: "staff" })).rejects.toThrow();
  });
  it("OTP tersimpan sebagai HMAC berkunci, bukan SHA-256 polos", async () => {
    const { createHash } = await import("node:crypto");
    const s = setup();
    await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    await s.flows.requestReset("owner@toko.id", H());
    await s.flows.idle();
    const otp = s.lastOtp("owner@toko.id", "Kode reset password");
    const plain = createHash("sha256").update(otp).digest("base64url");
    expect(JSON.stringify(s.db.verification)).not.toContain(plain);
    expect(await s.flows.checkResetOtp("owner@toko.id", otp, H())).toEqual({ ok: true });
  });
});

describe("batas penuh dan kunci pembatas", () => {
  it("isian tak valid tidak mengambil slot; kunci penuh memberi LOCKED dan kejadian limiter_full", async () => {
    const s = setup({ maxKeys: 3 });
    for (let i = 0; i < 20; i++) {
      expect(await s.flows.login(`sampah ${i}`, "salahsalah", H())).toEqual(WRONG);
      expect(await s.flows.login(`a:b${i}@toko.id`, "salahsalah", H())).toEqual(WRONG);
    }
    expect(await s.flows.requestReset("sampah x", H())).toEqual({ ok: true });
    for (const id of ["u1@toko.id", "u2@toko.id", "u3@toko.id"]) expect(await s.flows.login(id, "salahsalah", H())).toEqual(WRONG);
    expect(s.events.some((e) => e.type === "limiter_full")).toBe(false);
    const full = await s.flows.login("u4@toko.id", "salahsalah", H());
    expect(full).toMatchObject({ ok: false, code: "LOCKED" });
    expect(s.events.filter((e) => e.type === "limiter_full")).toHaveLength(1);
    expect(s.events.some((e) => e.type === "login_locked")).toBe(false);
    // kunci yang sudah ada tetap berjalan
    expect(await s.flows.login("u1@toko.id", "salahsalah", H())).toEqual(WRONG);
    // 43 hash password sungguhan: sekitar 3 detik, lebih lama saat seluruh suite berjalan paralel.
  }, 20_000);

  it("email dan username akun yang sama berbagi satu batas reset", async () => {
    const s = setup();
    await s.seed({ username: "budi", email: "budi@toko.id", password: "rahasia123" });
    expect(await s.flows.requestReset("budi@toko.id", H())).toEqual({ ok: true });
    expect(await s.flows.requestReset("budi", H())).toMatchObject({ ok: false, code: "LOCKED", retryAfterSec: 60 });
    await s.flows.idle();
    expect(s.mailsTo("budi@toko.id", "Kode reset password")).toHaveLength(1);
    // isian tak dikenal tetap memberi hasil yang sama
    expect(await s.flows.requestReset("hantu", H())).toEqual({ ok: true });
    expect(await s.flows.requestReset("hantu@toko.id", H())).toEqual({ ok: true });
  });
});

describe("perbaikan kecil (deferred minors)", () => {
  it("login: email dan username satu akun berbagi satu batas", async () => {
    const s = setup();
    await s.seed({ username: "kasir.satu", email: "owner@toko.id", password: "rahasia123" });
    for (let i = 0; i < 3; i++) await s.flows.login("owner@toko.id", "salahsalah", H());
    for (let i = 0; i < 2; i++) await s.flows.login("kasir.satu", "salahsalah", H());
    expect(await s.flows.login("kasir.satu", "rahasia123", H())).toMatchObject({ ok: false, code: "LOCKED" });
    expect(await s.flows.login("owner@toko.id", "rahasia123", H())).toMatchObject({ ok: false, code: "LOCKED" });
    // Akun lain tidak ikut tertahan.
    expect(await s.flows.login("lain@toko.id", "salahsalah", H())).toEqual(WRONG);
    advance(15 * 60_000);
    expect(await s.flows.login("kasir.satu", "rahasia123", H())).toEqual({ ok: true });
  });

  it("dua createPasswordLink bersamaan: hanya satu link yang hidup, yaitu yang terakhir", async () => {
    const s = setup();
    const id = await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    const [a, b] = await Promise.all([createPasswordLink(s.auth, id), createPasswordLink(s.auth, id)]);
    expect(s.db.verification.filter((v: { identifier: string }) => v.identifier === `password-link:${id}`)).toHaveLength(1);
    expect(await s.flows.setPasswordByToken(tokenOf(a.url), "passwordbaru1", H())).toMatchObject({ ok: false, code: "EXPIRED" });
    expect(await s.flows.setPasswordByToken(tokenOf(b.url), "passwordbaru1", H())).toEqual({ ok: true });
  });

  it("tanpa register: tidak ada peran bawaan diam-diam ('user'); peran wajib disebut", async () => {
    const s = setup();
    expect(s.auth.nini.defaultRole).toBeUndefined();
    const role = getTableConfig(authSchema.user).columns.find((c) => c.name === "role")!;
    expect(role.hasDefault).toBe(false);
    expect(role.notNull).toBe(true);
    await expect(createAccount(s.auth, { name: "X", email: "x@toko.id", role: "" })).rejects.toThrow("Peran");
    await expect(createAccount(s.auth, { name: "X", email: "x@toko.id" } as never)).rejects.toThrow("Peran");
  });

  it("plugin yang menulis ulang alamat permintaan tidak bisa membuka endpoint tertutup", async () => {
    const rewrite: BetterAuthPlugin = {
      id: "uji-tulis-ulang",
      async onRequest(request) {
        const url = new URL(request.url);
        if (!url.pathname.endsWith("/ok")) return;
        url.pathname = url.pathname.replace(/\/ok$/, "/is-username-available");
        return { request: new Request(url, { method: "POST", headers: request.headers, body: JSON.stringify({ username: "owner" }) }) };
      },
    };
    const s = setup({ plugins: [rewrite] });
    const res = await s.auth.handler(new Request("http://localhost:3000/api/auth/ok", { headers: { origin: "http://localhost:3000" } }));
    expect(res.status).toBe(404);
    // Tanpa penulisan ulang, /ok tetap terbuka.
    const plain = setup();
    expect((await plain.auth.handler(new Request("http://localhost:3000/api/auth/ok"))).status).toBe(200);
  });

  it("lupa password: isian yang sama ditahan sebelum menyentuh database", async () => {
    const s = setup();
    await s.seed({ email: "owner@toko.id", password: "rahasia123" });
    const c = await s.auth.$context;
    const lookup = vi.spyOn(c.internalAdapter, "findUserByEmail");
    expect(await s.flows.requestReset("owner@toko.id", H())).toEqual({ ok: true });
    const after = lookup.mock.calls.length;
    for (let i = 0; i < 5; i++) expect(await s.flows.requestReset("owner@toko.id", H())).toMatchObject({ code: "LOCKED" });
    expect(lookup.mock.calls.length).toBe(after);
    lookup.mockRestore();
  });
});
