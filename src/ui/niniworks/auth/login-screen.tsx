"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "../button";
import { Input } from "../form";
import { PasswordInput } from "../secret-input";
import { AuthLayout } from "./auth-layout";
import {
  AuthForm,
  ErrorNote,
  linkClass,
  Notice,
  OtpStep,
  RESEND_WAIT,
  SubmitButton,
  useAction,
  useCountdown,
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
}: AuthScreenProps & { onGoogle?(): void }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [missing, setMissing] = useState<{ identifier?: string; password?: string }>({});
  /** Email yang belum diverifikasi; terisi = tampilkan langkah OTP. */
  const [unverified, setUnverified] = useState("");
  const [verified, setVerified] = useState(false);
  const login = useAction();
  const locked = useCountdown();

  function submit() {
    const id = identifier.trim();
    const empty = {
      identifier: id ? undefined : "Isi email atau username.",
      password: password ? undefined : "Isi password.",
    };
    setMissing(empty);
    if (empty.identifier || empty.password) return;
    setVerified(false);
    locked.start(0);
    login.run(
      () => client.login(id, password),
      onSuccess,
      (f) => {
        if (f.code === "LOCKED" && f.retryAfterSec) locked.start(f.retryAfterSec);
        if (f.code === "UNVERIFIED" && id.includes("@")) {
          // Kirim kode baru; kalau gagal, tombol kirim ulang tetap tersedia.
          client.resendVerification(id).catch(() => {});
          setUnverified(id);
        }
      },
    );
  }

  if (unverified) {
    return (
      <AuthLayout appName={appName} title="Verifikasi email" description={unverified}>
        <OtpStep
          submitLabel="Verifikasi"
          demoOtp={demoOtp}
          notice="Akun belum diverifikasi. Masukkan kode yang dikirim ke email Anda."
          wait={RESEND_WAIT}
          onVerify={(otp) => client.verifyEmail(unverified, otp)}
          onResend={() => client.resendVerification(unverified)}
          onVerified={() => {
            setUnverified("");
            setVerified(true);
            login.clear();
          }}
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout appName={appName} title="Masuk" description="Pakai email atau username.">
      {verified && <Notice>Email terverifikasi. Silakan masuk.</Notice>}
      <ErrorNote>
        {login.error &&
          (locked.left > 0
            ? `${login.error.message} Coba lagi dalam ${Math.floor(locked.left / 60)} menit ${locked.left % 60} detik.`
            : login.error.message)}
      </ErrorNote>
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
        <Button variant="secondary" className="w-full" onClick={onGoogle}>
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
