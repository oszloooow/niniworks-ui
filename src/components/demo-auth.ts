/*
 * Adapter palsu untuk situs demo statis. Tidak ada server: setiap panggilan dicatat
 * di window.__calls (dibaca test e2e).
 *   password "salah123" -> login gagal
 *   identifier "kunci@..." -> ditahan 90 detik
 *   "baru@..." belum diverifikasi; "baru-gagal@..." kirim kodenya gagal
 *   OTP 123456 -> benar; OTP 000000 -> kedaluwarsa saat password disimpan
 */
import type { AuthClient, AuthResult } from "@/ui/niniworks/auth/client";

export const DEMO_OTP = "123456";

async function call(entry: unknown[], result: AuthResult = { ok: true }): Promise<AuthResult> {
  const w = window as unknown as { __calls?: unknown[][] };
  (w.__calls ??= []).push(entry);
  await new Promise((resolve) => setTimeout(resolve, 300));
  return result;
}

const locked: AuthResult = { ok: false, code: "LOCKED", message: "Terlalu banyak percobaan.", retryAfterSec: 90 };
const wrongCode: AuthResult = { ok: false, code: "INVALID", message: "Kode salah." };
const checkCode = (otp: string) => (otp === DEMO_OTP ? undefined : wrongCode);

export const demoGoogle = async () => void (await call(["google"]));

export const demoAuth: AuthClient = {
  login: (identifier, password) =>
    call(
      ["login", identifier, password],
      password === "salah123"
        ? { ok: false, code: "INVALID", message: "Username/email atau password salah." }
        : identifier.startsWith("kunci@")
          ? locked
          : /^baru[@-]/.test(identifier)
          ? { ok: false, code: "UNVERIFIED", message: "Email belum diverifikasi." }
          : undefined,
    ),
  register: (data) => call(["register", data]),
  verifyEmail: (email, otp) => call(["verifyEmail", email, otp], checkCode(otp)),
  resendVerification: (email) =>
    call(
      ["resendVerification", email],
      email.startsWith("baru-gagal@") ? { ok: false, code: "ERROR", message: "Email gagal dikirim." } : undefined,
    ),
  requestReset: (identifier) =>
    call(["requestReset", identifier], identifier.startsWith("kunci@") ? locked : undefined),
  checkResetOtp: (identifier, otp) =>
    call(["checkResetOtp", identifier, otp], otp === "000000" ? undefined : checkCode(otp)),
  resetPassword: (identifier, otp, password) =>
    call(
      ["resetPassword", identifier, otp, password],
      otp === "000000" ? { ok: false, code: "EXPIRED", message: "Kode sudah kedaluwarsa." } : undefined,
    ),
  setPasswordByToken: (token, password) => call(["setPasswordByToken", token, password]),
  changePassword: (current, next) => call(["changePassword", current, next]),
};
