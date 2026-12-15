import { betterAuth, type BetterAuthOptions, type BetterAuthPlugin } from "better-auth";
import { emailOTP, username } from "better-auth/plugins";
import { renderEmail, type EmailData, type EmailKind } from "../../email/templates";
import type { Mailer } from "../../email/send";
import { emailSchema, isInternalEmail, usernameSchema } from "./identity";
import { createLimiter, type Limiter } from "./limiter";

/** Kejadian untuk catatan audit. Tidak pernah memuat kode, password, atau token. */
export interface AuthEvent {
  type: string;
  userId?: string;
}

export interface NiniAuthOptions {
  database: BetterAuthOptions["database"];
  secret: string;
  baseURL: string;
  appName: string;
  mailer: Mailer;
  /** Register publik. Bawaan mati: akun dibuat admin lewat undangan. */
  allowRegister?: boolean;
  /** Peran akun yang mendaftar sendiri. Harus peran paling rendah. */
  defaultRole?: string;
  google?: { clientId: string; clientSecret: string };
  onEvent?: (e: AuthEvent) => void;
  /** Hanya untuk pembatas percobaan. */
  now?: () => number;
  /** Mis. [nextCookies()] dari "better-auth/next-js". nextCookies harus yang terakhir. */
  plugins?: BetterAuthPlugin[];
}

/** Keadaan yang dipakai flows. Menempel di objek auth sebagai `auth.nini`. */
export interface NiniRuntime {
  appName: string;
  baseURL: string;
  allowRegister: boolean;
  defaultRole: string;
  emit(e: AuthEvent): void;
  /** Kirim email. Tidak pernah melempar; alamat dicek ASCII dulu; akun tanpa email dilewati. */
  send(kind: EmailKind, to: string, data?: Partial<EmailData>): Promise<{ sent: boolean; error?: string }>;
  /** Jalankan di latar belakang (jawaban layar tidak menunggu SMTP) dan lacak supaya bisa ditunggu. */
  background(task: Promise<unknown>): void;
  idle(): Promise<void>;
  limits: {
    /** 5 percobaan masuk per 15 menit per akun. */
    login: Limiter;
    /** Jeda 60 detik antar pengiriman kode. */
    cooldown: Limiter;
    /** Maksimal 3 pengiriman kode per 15 menit. */
    quota: Limiter;
    /** Ganti password dari sesi: 5 per 15 menit per pengguna. */
    change: Limiter;
  };
}

const MIN = 60_000;
export const MAIL_OFF = "Email belum aktif.";
export const MAIL_FAILED = "Email gagal dikirim.";

/** Endpoint HTTP bawaan yang melewati pembatas Niniworks. Semuanya hanya lewat flows (auth.api). */
export const DISABLED_PATHS = [
  "/sign-in/email",
  "/sign-in/username",
  "/sign-in/email-otp",
  "/sign-up/email",
  "/request-password-reset",
  "/reset-password",
  "/reset-password/:token",
  "/forget-password",
  "/change-password",
  "/set-password",
  "/verify-email",
  "/send-verification-email",
  "/change-email",
  "/delete-user",
  "/email-otp/send-verification-otp",
  "/email-otp/check-verification-otp",
  "/email-otp/verify-email",
  "/email-otp/request-password-reset",
  "/email-otp/reset-password",
  "/forget-password/email-otp",
  "/email-otp/request-email-change",
  "/email-otp/change-email",
];

export function createNiniAuth(opts: NiniAuthOptions) {
  const now = opts.now ?? Date.now;
  const pending = new Set<Promise<unknown>>();
  const emit = (e: AuthEvent) => {
    try {
      opts.onEvent?.(e);
    } catch {
      /* catatan audit tidak boleh menjatuhkan alur */
    }
  };

  const runtime: NiniRuntime = {
    appName: opts.appName,
    baseURL: opts.baseURL.replace(/\/+$/, ""),
    allowRegister: opts.allowRegister === true,
    defaultRole: opts.defaultRole ?? "user",
    emit,
    async send(kind, to, data) {
      try {
        if (typeof to !== "string" || isInternalEmail(to) || !emailSchema.safeParse(to).success) {
          return { sent: false, error: MAIL_FAILED };
        }
        const result = await opts.mailer(to, renderEmail(kind, { appName: opts.appName, ...data }));
        if (result.sent === true) return { sent: true };
        // Hanya dua teks baku yang diteruskan; teks lain dari mailer bisa memuat alamat atau kredensial.
        return { sent: false, error: result.error === MAIL_OFF ? MAIL_OFF : MAIL_FAILED };
      } catch {
        return { sent: false, error: MAIL_FAILED };
      }
    },
    background(task) {
      const p = task.catch(() => undefined).finally(() => pending.delete(p));
      pending.add(p);
    },
    async idle() {
      while (pending.size) await Promise.all([...pending]);
    },
    limits: {
      login: createLimiter({ max: 5, windowMs: 15 * MIN, now }),
      cooldown: createLimiter({ max: 1, windowMs: MIN, now }),
      quota: createLimiter({ max: 3, windowMs: 15 * MIN, now }),
      change: createLimiter({ max: 5, windowMs: 15 * MIN, now }),
    },
  };

  // Diisi sesudah betterAuth() jadi; dipakai hook sesi.
  const ref: { ready?: () => Promise<{ findUserById(id: string): Promise<unknown> }> } = {};

  const auth = betterAuth({
    appName: opts.appName,
    baseURL: opts.baseURL,
    secret: opts.secret,
    database: opts.database,
    disabledPaths: DISABLED_PATHS,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      revokeSessionsOnPasswordReset: true,
      onPasswordReset: async ({ user }) => {
        runtime.emit({ type: "password_reset", userId: user.id });
        runtime.background(runtime.send("password-changed", user.email, { name: user.name }));
      },
    },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    user: {
      additionalFields: {
        role: { type: "string", required: false, defaultValue: runtime.defaultRole, input: false },
        active: { type: "boolean", required: false, defaultValue: true, input: false },
      },
    },
    ...(opts.google
      ? {
          socialProviders: { google: { ...opts.google, disableSignUp: true } },
          account: { accountLinking: { enabled: true, trustedProviders: ["google"] } },
        }
      : {}),
    databaseHooks: {
      session: {
        create: {
          // Jaring pengaman: akun nonaktif tidak bisa punya sesi lewat jalur apa pun (mis. Google).
          before: async (session) => {
            const { findUserById } = await (ref.ready as NonNullable<typeof ref.ready>)();
            const user = (await findUserById(session.userId)) as { active?: boolean | null } | null;
            if (user && user.active === false) return false;
            return undefined;
          },
        },
      },
    },
    plugins: [
      username({
        minUsernameLength: 3,
        maxUsernameLength: 30,
        usernameValidator: (v) => usernameSchema.safeParse(v).success,
      }),
      emailOTP({
        otpLength: 6,
        expiresIn: 900,
        allowedAttempts: 5,
        storeOTP: "hashed",
        // Kode dibuat lewat createVerificationOTP dan dikirim oleh flows; jalur kirim bawaan mati.
        sendVerificationOTP: async () => {},
      }),
      ...(opts.plugins ?? []),
    ],
  });

  ref.ready = async () => (await auth.$context).internalAdapter;

  return Object.assign(auth, { nini: runtime });
}

export type NiniAuth = ReturnType<typeof createNiniAuth>;
