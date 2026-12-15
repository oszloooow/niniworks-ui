/** Kontrak antara layar auth dan server. Server (atau adapter demo) yang mengimplementasikan. */

export type AuthResult =
  | { ok: true }
  | {
      ok: false;
      code: "INVALID" | "LOCKED" | "INACTIVE" | "EXPIRED" | "UNVERIFIED" | "ERROR";
      message: string;
      retryAfterSec?: number;
    };

export interface AuthClient {
  login(identifier: string, password: string): Promise<AuthResult>;
  register(data: { name: string; email: string; password: string }): Promise<AuthResult>;
  verifyEmail(email: string, otp: string): Promise<AuthResult>;
  resendVerification(email: string): Promise<AuthResult>;
  requestReset(identifier: string): Promise<AuthResult>;
  checkResetOtp(identifier: string, otp: string): Promise<AuthResult>;
  resetPassword(identifier: string, otp: string, password: string): Promise<AuthResult>;
  setPasswordByToken(token: string, password: string): Promise<AuthResult>;
  changePassword(current: string, next: string): Promise<AuthResult>;
}
