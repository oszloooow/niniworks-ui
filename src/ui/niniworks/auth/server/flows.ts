import { createHash, createHmac, randomBytes } from "node:crypto";
import type { AuthResult } from "../client";
import { passwordError } from "../rules";
import type { NiniAuth } from "./auth";
import {
  emailSchema,
  internalEmail,
  isInternalEmail,
  normalizeIdentifier,
  parseIdentifier,
  usernameSchema,
  type Identifier,
} from "./identity";
import { consumePasswordLink, createPasswordLink } from "./links";

export { createPasswordLink } from "./links";

type Fail = Extract<AuthResult, { ok: false }>;
const OK: AuthResult = { ok: true };
const fail = (code: Fail["code"], message: string, retryAfterSec?: number): Fail =>
  retryAfterSec === undefined ? { ok: false, code, message } : { ok: false, code, message, retryAfterSec };

export const MSG = {
  loginFailed: "Username/email atau password salah.",
  inactive: "Akun Anda dinonaktifkan. Hubungi admin.",
  unverified: "Email belum diverifikasi.",
  // Tanpa teks durasi: layar menambahkan sisa waktunya sendiri dari retryAfterSec.
  locked: "Terlalu banyak percobaan. Coba lagi nanti.",
  otpWrong: "Kode salah atau sudah tidak berlaku.",
  otpExpired: "Kode kedaluwarsa. Kirim kode baru.",
  otpTooMany: "Terlalu banyak salah memasukkan kode. Kirim kode baru.",
  linkDead: "Link sudah tidak berlaku. Minta link baru ke admin.",
  trouble: "Terjadi gangguan. Coba lagi.",
  noSession: "Sesi berakhir. Silakan masuk lagi.",
  registerClosed: "Pendaftaran belum dibuka.",
  currentWrong: "Password saat ini salah.",
} as const;

interface UserRow {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  active?: boolean | null;
  role?: string | null;
  username?: string | null;
}

const OTP_RE = /^\d{6}$/;

function codeOf(e: unknown): string | undefined {
  const body = (e as { body?: { code?: unknown } } | null)?.body;
  return typeof body?.code === "string" ? body.code : undefined;
}

/** Galat OTP Better Auth menjadi hasil untuk layar. */
function otpFailure(e: unknown, emit: (e: { type: string }) => void): Fail {
  switch (codeOf(e)) {
    case "OTP_EXPIRED":
      return fail("EXPIRED", MSG.otpExpired);
    case "TOO_MANY_ATTEMPTS":
      return fail("INVALID", MSG.otpTooMany);
    case "INVALID_OTP":
    case "USER_NOT_FOUND":
      return fail("INVALID", MSG.otpWrong);
    default:
      emit({ type: "error" });
      return fail("ERROR", MSG.trouble);
  }
}

const dummyHashes = new WeakMap<object, Promise<string>>();

export function createFlows(auth: NiniAuth) {
  const rt = auth.nini;
  const ctx = () => auth.$context;

  async function findUser(ident: Identifier): Promise<UserRow | null> {
    if (!ident) return null;
    const c = await ctx();
    if (ident.kind === "email") {
      const found = await c.internalAdapter.findUserByEmail(ident.value, { includeAccounts: false });
      return (found?.user as UserRow | undefined) ?? null;
    }
    return (await c.adapter.findOne<UserRow>({ model: "user", where: [{ field: "username", value: ident.value }] })) ?? null;
  }

  /** Jeda 60 detik dan maksimal 3 pengiriman per 15 menit, per kunci. */
  function takeResend(key: string) {
    const c = rt.limits.cooldown.take(key);
    return c.ok ? rt.limits.quota.take(key) : c;
  }
  /** Galat tak terduga: dicatat tanpa rincian (pesan galat bisa memuat alamat atau rahasia). */
  const trouble = (): Fail => {
    rt.emit({ type: "error" });
    return fail("ERROR", MSG.trouble);
  };
  const locked = (retryAfterSec: number) => fail("LOCKED", MSG.locked, retryAfterSec);
  /** Hasil ditahan. Kunci penuh dicatat terpisah dari percobaan berlebih supaya operator melihat serangan. */
  const held = (t: { retryAfterSec: number; full?: boolean }, event = "locked") => {
    rt.emit({ type: t.full ? "limiter_full" : event });
    return locked(t.retryAfterSec);
  };
  // Kunci acak per proses untuk isian tak dikenal (pembatas hanya di memori).
  const limitSalt = randomBytes(16);

  /**
   * Kunci kode reset. Akun yang ada memakai emailnya; identifier yang tak dikenal memakai alamat
   * bayangan, supaya kode tetap dibuat, kedaluwarsa, dan menghitung percobaan persis sama.
   */
  async function resetKey(raw: unknown): Promise<{ key: string; user: UserRow | null; accountLimitKey: string | null }> {
    const ident = parseIdentifier(raw);
    const user = await findUser(ident);
    const normalized = normalizeIdentifier(raw);
    const digest = createHash("sha256").update(normalized).digest("hex").slice(0, 32);
    // Batas kedua per akun (id): email dan username milik satu akun berbagi satu batas.
    const accountLimitKey = user ? `reset:u:${user.id}` : null;
    // Akun username-saja (alamat internal) tak punya kotak surat: diperlakukan seperti akun tak ada,
    // dan memakai link dari admin. Tidak ada kode asli yang dibuat untuknya.
    if (user && !isInternalEmail(user.email)) return { key: user.email.toLowerCase(), user, accountLimitKey };
    return { key: `d-${digest}@reset.invalid`, user: null, accountLimitKey };
  }

  /** Kunci batas per isian (HMAC acak per proses), dipakai sebelum menyentuh database. */
  const inputLimitKey = (prefix: string, raw: unknown) =>
    `${prefix}:${createHmac("sha256", limitSalt).update(normalizeIdentifier(raw)).digest("hex").slice(0, 32)}`;

  const issueOtp = (email: string, type: "email-verification" | "forget-password") =>
    auth.api.createVerificationOTP({ body: { email, type } });

  // ---- login ----------------------------------------------------------------------------

  async function login(identifier: string, password: string, headers: Headers): Promise<AuthResult> {
    // Hanya isian yang bentuknya valid yang mengambil slot pembatas; sampah ditolak tanpa
    // memenuhi peta kunci (jalur waktunya sama: tetap membayar verifikasi hash).
    const ident = parseIdentifier(identifier);
    const key = `login:${normalizeIdentifier(identifier)}`;
    if (ident) {
      const taken = rt.limits.login.take(key);
      if (!taken.ok) return held(taken, "login_locked");
    }
    try {
      const c = await ctx();
      const user = await findUser(ident);
      // Batas kedua per akun: email dan username satu akun berbagi satu hitungan
      // (tanpa ini tiap bentuk identitas mendapat 5 percobaan sendiri).
      const accountKey = user ? `login:u:${user.id}` : null;
      if (accountKey) {
        const taken = rt.limits.login.take(accountKey);
        if (!taken.ok) return held(taken, "login_locked");
      }
      const credential = user ? await c.internalAdapter.findCredentialAccount(user.id) : null;
      // Akun yang tak ada tetap membayar waktu verifikasi, supaya tidak bisa dibedakan dari lamanya.
      let dummy = dummyHashes.get(c);
      if (!dummy) dummyHashes.set(c, (dummy = c.password.hash("niniworks-dummy-password")));
      const hash = credential?.password ?? (await dummy);
      const pw = typeof password === "string" && password.length <= 128 ? password : "";
      const match = await c.password.verify({ hash, password: pw });
      if (!user || !credential?.password || !match) {
        rt.emit({ type: "login_failed" });
        return fail("INVALID", MSG.loginFailed);
      }
      if (user.active === false) {
        rt.emit({ type: "login_inactive", userId: user.id });
        return fail("INACTIVE", MSG.inactive);
      }
      if (!user.emailVerified) return fail("UNVERIFIED", MSG.unverified);
      await auth.api.signInEmail({ body: { email: user.email, password: pw }, headers });
      rt.limits.login.reset(key);
      if (accountKey) rt.limits.login.reset(accountKey);
      rt.emit({ type: "login", userId: user.id });
      return OK;
    } catch {
      return trouble();
    }
  }

  // ---- register -------------------------------------------------------------------------

  async function register(data: { name: string; email: string; password: string }, headers: Headers): Promise<AuthResult> {
    void headers;
    if (!rt.allowRegister) return fail("ERROR", MSG.registerClosed);
    const email = normalizeIdentifier(data?.email);
    const name = typeof data?.name === "string" ? data.name.trim() : "";
    const password = typeof data?.password === "string" ? data.password : "";
    if (!emailSchema.safeParse(email).success || isInternalEmail(email)) return fail("INVALID", "Email tidak valid.");
    if (!name || name.length > 100) return fail("INVALID", "Isi nama Anda.");
    const pwError = passwordError(password);
    if (pwError || password.length > 128) return fail("INVALID", pwError ?? "Password terlalu panjang.");

    const taken = takeResend(`verify:${email}`);
    if (!taken.ok) return held(taken);

    try {
      const c = await ctx();
      // Hash dibayar di kedua jalur, sebelum bercabang, supaya waktunya tidak membedakan email terdaftar.
      const hash = await c.password.hash(password);
      const existing = await c.internalAdapter.findUserByEmail(email, { includeAccounts: false });
      if (existing) {
        // Layar menjawab sama; hanya pemilik email yang diberi tahu.
        rt.background(
          rt.send("already-registered", email, { name: existing.user.name, url: `${rt.baseURL}/login` }).then((r) => {
            if (!r.sent) rt.emit({ type: "email_failed", userId: existing.user.id });
          }),
        );
      } else {
        const user = await c.internalAdapter.createUser(
          { name, email, emailVerified: false, role: rt.defaultRole, active: true } as never,
          { method: "email-password" },
        );
        await c.internalAdapter.createAccount({ userId: user.id, providerId: "credential", accountId: user.id, password: hash });
        rt.emit({ type: "register", userId: user.id });
        const otp = await issueOtp(email, "email-verification");
        // Di latar belakang, sama seperti jalur "sudah terdaftar": lamanya atau gagalnya SMTP tidak
        // membedakan keduanya. Pengguna yang tak menerima kode memakai "kirim ulang".
        rt.background(
          rt.send("verify-otp", email, { name, otp }).then((r) => {
            if (!r.sent) rt.emit({ type: "email_failed", userId: user.id });
          }),
        );
      }
      return OK;
    } catch {
      return trouble();
    }
  }

  async function verifyEmail(email: string, otp: string, headers: Headers): Promise<AuthResult> {
    void headers;
    const e = normalizeIdentifier(email);
    if (!emailSchema.safeParse(e).success || typeof otp !== "string" || !OTP_RE.test(otp)) {
      return fail("INVALID", MSG.otpWrong);
    }
    try {
      // Tidak masuk otomatis: setelah verifikasi pengguna tetap harus login.
      await auth.api.verifyEmailOTP({ body: { email: e, otp } });
      return OK;
    } catch (err) {
      return otpFailure(err, rt.emit);
    }
  }

  async function resendVerification(email: string, headers: Headers): Promise<AuthResult> {
    void headers;
    const e = normalizeIdentifier(email);
    if (!emailSchema.safeParse(e).success) return OK;
    const taken = takeResend(`verify:${e}`);
    if (!taken.ok) return held(taken);
    try {
      const c = await ctx();
      const found = await c.internalAdapter.findUserByEmail(e, { includeAccounts: false });
      // Jawaban sama untuk akun tak ada, sudah terverifikasi, atau belum; pengiriman di latar belakang.
      if (found && !found.user.emailVerified) {
        const otp = await issueOtp(e, "email-verification");
        rt.background(
          rt.send("verify-otp", e, { name: found.user.name, otp }).then((r) => {
            if (!r.sent) rt.emit({ type: "email_failed", userId: found.user.id });
          }),
        );
      }
      return OK;
    } catch {
      return trouble();
    }
  }

  // ---- lupa dan reset password ----------------------------------------------------------

  async function requestReset(identifier: string, headers: Headers): Promise<AuthResult> {
    void headers;
    if (!normalizeIdentifier(identifier)) return fail("INVALID", "Isi email atau username.");
    // Isian yang bentuknya tak valid tidak mengambil slot dan tidak membuat kode bayangan.
    if (!parseIdentifier(identifier)) return OK;
    // Batas per isian dulu, sebelum query database: isian yang sama berulang-ulang tidak
    // membebani database. (Isian yang berbeda-beda tetap wajib dibatasi per IP di Nginx/Cloudflare.)
    const first = takeResend(inputLimitKey("reset:i", identifier));
    if (!first.ok) return held(first);
    try {
      const { key, user, accountLimitKey } = await resetKey(identifier);
      // Lalu per akun, supaya email dan username satu akun tidak menggandakan kuota.
      if (accountLimitKey) {
        const taken = takeResend(accountLimitKey);
        if (!taken.ok) return held(taken);
      }
      const otp = await issueOtp(key, "forget-password");
      if (user) {
        // Di latar belakang: lamanya SMTP tidak membedakan akun ada dan tidak ada, dan SMTP gagal
        // tidak mengubah jawaban. Kegagalan hanya dicatat.
        rt.background(
          rt.send("reset-otp", user.email, { name: user.name, otp }).then((r) => {
            if (!r.sent) rt.emit({ type: "email_failed", userId: user.id });
          }),
        );
      }
      return OK;
    } catch {
      return trouble();
    }
  }

  async function checkResetOtp(identifier: string, otp: string, headers: Headers): Promise<AuthResult> {
    void headers;
    if (typeof otp !== "string" || !OTP_RE.test(otp)) return fail("INVALID", MSG.otpWrong);
    try {
      const { key } = await resetKey(identifier);
      await auth.api.checkVerificationOTP({ body: { email: key, type: "forget-password", otp } });
      return OK;
    } catch (err) {
      return otpFailure(err, rt.emit);
    }
  }

  async function resetPassword(identifier: string, otp: string, password: string, headers: Headers): Promise<AuthResult> {
    void headers;
    const pwError = passwordError(typeof password === "string" ? password : "");
    if (pwError) return fail("INVALID", pwError);
    if (password.length > 128) return fail("INVALID", "Password terlalu panjang.");
    if (typeof otp !== "string" || !OTP_RE.test(otp)) return fail("INVALID", MSG.otpWrong);
    try {
      const { key } = await resetKey(identifier);
      // Sesi lama dikeluarkan dan email pemberitahuan dikirim lewat onPasswordReset.
      await auth.api.resetPasswordEmailOTP({ body: { email: key, otp, password } });
      return OK;
    } catch (err) {
      return otpFailure(err, rt.emit);
    }
  }

  // ---- link undangan atau reset ---------------------------------------------------------

  async function setPasswordByToken(token: string, password: string, headers: Headers): Promise<AuthResult> {
    void headers;
    // Password dicek dulu supaya password terlalu pendek tidak menghanguskan link.
    const pwError = passwordError(typeof password === "string" ? password : "");
    if (pwError) return fail("INVALID", pwError);
    if (password.length > 128) return fail("INVALID", "Password terlalu panjang.");
    let link: Awaited<ReturnType<typeof consumePasswordLink>> = null;
    try {
      link = await consumePasswordLink(auth, token);
      if (!link) return fail("EXPIRED", MSG.linkDead);
      const c = await ctx();
      const user = await c.internalAdapter.findUserById(link.userId);
      if (!user) return fail("EXPIRED", MSG.linkDead);
      const existing = await c.internalAdapter.findCredentialAccount(user.id);
      const hash = await c.password.hash(password);
      await c.internalAdapter.deleteUserSessions(user.id);
      if (existing) await c.internalAdapter.updatePassword(user.id, hash);
      else await c.internalAdapter.createAccount({ userId: user.id, providerId: "credential", accountId: user.id, password: hash });
      rt.emit({ type: existing ? "password_reset" : "password_set", userId: user.id });
      if (existing) rt.background(rt.send("password-changed", user.email, { name: user.name }));
      return OK;
    } catch {
      // Link tidak boleh hangus karena gangguan sementara.
      await link?.restore().catch(() => undefined);
      return trouble();
    }
  }

  async function changePassword(current: string, next: string, headers: Headers): Promise<AuthResult> {
    try {
      const session = await auth.api.getSession({ headers });
      if (!session) return fail("EXPIRED", MSG.noSession);
      const pwError = passwordError(typeof next === "string" ? next : "");
      if (pwError) return fail("INVALID", pwError);
      if (next.length > 128) return fail("INVALID", "Password terlalu panjang.");
      const key = `change:${session.user.id}`;
      const taken = rt.limits.change.take(key);
      if (!taken.ok) return held(taken);
      try {
        await auth.api.changePassword({
          body: { currentPassword: typeof current === "string" ? current : "", newPassword: next, revokeOtherSessions: true },
          headers,
        });
      } catch (err) {
        const code = codeOf(err);
        if (code === "INVALID_PASSWORD") return fail("INVALID", MSG.currentWrong);
        return trouble();
      }
      rt.limits.change.reset(key);
      rt.emit({ type: "password_changed", userId: session.user.id });
      rt.background(rt.send("password-changed", session.user.email, { name: session.user.name }));
      return OK;
    } catch {
      return trouble();
    }
  }

  return {
    login,
    register,
    verifyEmail,
    resendVerification,
    requestReset,
    checkResetOtp,
    resetPassword,
    setPasswordByToken,
    changePassword,
    /** Menunggu email latar belakang selesai (untuk tes dan saat server berhenti). */
    idle: () => rt.idle(),
  };
}

export type Flows = ReturnType<typeof createFlows>;

// ---- administrasi akun (dipanggil dari kode admin aplikasi, bukan dari layar auth) -------------

/**
 * TIDAK memeriksa siapa pelakunya atau apakah peran boleh diberikan. Server action aplikasi
 * WAJIB memanggil `assertCanAssignRole` (auth/permissions.ts) lebih dulu; lihat actions.template.ts.
 */
export async function createAccount(
  auth: NiniAuth,
  data: { name: string; username?: string; email?: string; role: string },
): Promise<{ userId: string; inviteUrl: string; emailSent?: boolean }> {
  const rt = auth.nini;
  const name = typeof data.name === "string" ? data.name.trim() : "";
  if (!name || name.length > 100) throw new Error("Nama wajib diisi.");
  const username = data.username ? normalizeIdentifier(data.username) : undefined;
  const realEmail = data.email ? normalizeIdentifier(data.email) : undefined;
  if (!username && !realEmail) throw new Error("Isi email atau username.");
  if (username && !usernameSchema.safeParse(username).success) throw new Error("Username tidak valid.");
  if (realEmail && (!emailSchema.safeParse(realEmail).success || isInternalEmail(realEmail))) {
    throw new Error("Email tidak valid.");
  }
  const email = realEmail ?? internalEmail(username as string);
  // Tidak ada peran bawaan: peran yang lupa diisi gagal di sini, bukan diam-diam menjadi peran
  // yang mungkin tidak ada di ROLE_RANK aplikasi.
  if (typeof data.role !== "string" || !data.role.trim()) throw new Error("Peran wajib dipilih.");

  const c = await auth.$context;
  if (await c.internalAdapter.findUserByEmail(email, { includeAccounts: false })) throw new Error("Email atau username sudah dipakai.");
  if (username && (await c.adapter.findOne({ model: "user", where: [{ field: "username", value: username }] }))) {
    throw new Error("Email atau username sudah dipakai.");
  }
  const user = await c.internalAdapter.createUser({
    name,
    email,
    // Admin yang memastikan akunnya; pemilik membuktikan email lewat link undangan.
    emailVerified: true,
    role: data.role,
    active: true,
    ...(username ? { username, displayUsername: username } : {}),
  } as never, { method: "email-password" });
  const { url } = await createPasswordLink(auth, user.id);
  rt.emit({ type: "account_created", userId: user.id });
  let emailSent: boolean | undefined;
  if (realEmail) {
    // Gagal kirim tidak membatalkan akun; admin bisa mengirim ulang atau membagikan link.
    const sent = await rt.send("invite", realEmail, { name, url });
    emailSent = sent.sent;
    if (!sent.sent) rt.emit({ type: "email_failed", userId: user.id });
  }
  return { userId: user.id, inviteUrl: url, emailSent };
}

/**
 * TIDAK memeriksa pelaku. Untuk menonaktifkan, server action aplikasi WAJIB memanggil
 * `assertCanDeactivate` (auth/permissions.ts) dengan daftar pengguna dari database lebih dulu.
 */
export async function setActive(auth: NiniAuth, userId: string, active: boolean): Promise<void> {
  const rt = auth.nini;
  const c = await auth.$context;
  const user = await c.internalAdapter.findUserById(userId);
  if (!user) throw new Error("Akun tidak ditemukan.");
  await c.internalAdapter.updateUser(userId, { active } as never);
  if (!active) await c.internalAdapter.deleteUserSessions(userId);
  rt.emit({ type: active ? "account_enabled" : "account_disabled", userId });
  const sent = await rt.send(active ? "account-enabled" : "account-disabled", user.email, {
    name: user.name,
    ...(active ? { url: `${rt.baseURL}/login` } : {}),
  });
  if (!sent.sent && !isInternalEmail(user.email)) rt.emit({ type: "email_failed", userId });
}
