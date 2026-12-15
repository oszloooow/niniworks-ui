"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "../button";
import { Input } from "../form";
import { PasswordInput } from "../secret-input";
import { AuthLayout } from "./auth-layout";
import type { AuthResult } from "./client";
import {
  AuthForm,
  BackButton,
  ErrorNote,
  GANGGUAN,
  linkClass,
  Notice,
  OtpStep,
  RESEND_WAIT,
  SubmitButton,
  useAction,
  type AuthScreenProps,
} from "./shared";

export function LoginScreen({
  client,
  appName,
  onSuccess,
  allowRegister,
  demoRoles,
  demoOtp,
  onGoogle,
}: AuthScreenProps & { onGoogle?(): void | Promise<void> }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [missing, setMissing] = useState<{ identifier?: string; password?: string }>({});
  /** Email yang belum diverifikasi; terisi = tampilkan langkah OTP. */
  const [unverified, setUnverified] = useState("");
  const [sendFailure, setSendFailure] = useState<Extract<AuthResult, { ok: false }> | null>(null);
  const [verified, setVerified] = useState(false);
  const login = useAction();
  const google = useAction({ reusable: true });

  function submit() {
    const id = identifier.trim();
    const empty = {
      identifier: id ? undefined : "Isi email atau username.",
      password: password ? undefined : "Isi password.",
    };
    setMissing(empty);
    if (empty.identifier || empty.password) return;
    setVerified(false);
    // Hasil kirim kode ditunggu dulu supaya layar OTP tidak mengaku terkirim padahal gagal.
    let sent: AuthResult = { ok: true };
    login.run(
      async () => {
        const result = await client.login(id, password);
        if (!result.ok && result.code === "UNVERIFIED" && id.includes("@")) {
          sent = await client.resendVerification(id).catch(() => GANGGUAN);
        }
        return result;
      },
      onSuccess,
      (f) => {
        if (f.code === "UNVERIFIED" && id.includes("@")) {
          setSendFailure(sent.ok ? null : sent);
          setUnverified(id);
        }
      },
    );
  }

  function leaveVerify() {
    setUnverified("");
    login.clear();
  }

  if (unverified) {
    return (
      <AuthLayout appName={appName} title="Verifikasi email" description={unverified}>
        <OtpStep
          submitLabel="Verifikasi"
          demoOtp={demoOtp}
          notice="Akun belum diverifikasi. Masukkan kode yang dikirim ke email Anda."
          unsentNotice="Akun belum diverifikasi. Kode belum terkirim."
          sendFailure={sendFailure}
          wait={sendFailure ? (sendFailure.retryAfterSec ?? 0) : RESEND_WAIT}
          onVerify={(otp) => client.verifyEmail(unverified, otp)}
          onResend={() => client.resendVerification(unverified)}
          onVerified={() => {
            setVerified(true);
            leaveVerify();
          }}
        />
        <BackButton onClick={leaveVerify} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout appName={appName} title="Masuk" description="Pakai email atau username.">
      {verified && <Notice>Email terverifikasi. Silakan masuk.</Notice>}
      <ErrorNote>{login.message ?? google.message}</ErrorNote>
      <AuthForm onSubmit={submit}>
        <Input
          label="Email atau username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          error={missing.identifier}
        />
        <PasswordInput
          label="Password"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={missing.password}
        />
        <div className="flex justify-end">
          <Link href="/lupa-password" className={linkClass}>
            Lupa password?
          </Link>
        </div>
        <SubmitButton busy={login.busy}>Masuk</SubmitButton>
      </AuthForm>
      {onGoogle && (
        <Button
          variant="secondary"
          className="w-full"
          loading={google.busy}
          onClick={() =>
            google.run(
              async () => {
                await onGoogle();
                return { ok: true };
              },
              () => {},
            )
          }
        >
          Masuk dengan Google
        </Button>
      )}
      {allowRegister && (
        <p className="text-center text-sm text-ink-muted">
          Belum punya akun?{" "}
          <Link href="/register" className={linkClass}>
            Daftar
          </Link>
        </p>
      )}
      {demoRoles && demoRoles.length > 0 && (
        <div className="space-y-2 border-t-[1.5px] border-dashed border-line-strong pt-4">
          <p className="text-sm font-bold text-ink">Mode demo: masuk sebagai</p>
          <div className="grid grid-cols-2 gap-2">
            {demoRoles.map((role) => (
              <Button key={role.label} variant="secondary" onClick={role.onClick}>
                {role.label}
              </Button>
            ))}
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
