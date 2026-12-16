"use client";

import { useState } from "react";
import Link from "next/link";
import { Input } from "../form";
import { PasswordInput } from "../secret-input";
import { AuthLayout } from "./auth-layout";
import { Button } from "../button";
import {
  AuthForm,
  BackButton,
  ErrorNote,
  linkClass,
  newPasswordErrors,
  OtpStep,
  ResendButton,
  RESEND_WAIT,
  SubmitButton,
  useAction,
  type AuthScreenProps,
} from "./shared";

/** Tiga langkah: minta kode, isi kode, password baru. */
export function ForgotPasswordScreen({ client, appName, onSuccess, demoOtp }: AuthScreenProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [identifier, setIdentifier] = useState("");
  const [missing, setMissing] = useState(false);
  const [otp, setOtp] = useState("");
  const [sentAt, setSentAt] = useState(0);
  // Disimpan di sini supaya tetap ada saat harus minta kode baru.
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const request = useAction();
  const reset = useAction();

  const id = identifier.trim();
  /** Sisa jeda saat tombol kirim ulang dipasang. */
  const [wait, setWait] = useState(RESEND_WAIT);

  async function send() {
    const result = await client.requestReset(id);
    if (result.ok) setSentAt(Date.now());
    return result;
  }

  function goToStep2(seconds: number) {
    setWait(seconds);
    setStep(2);
  }

  function save() {
    const found = newPasswordErrors(password, confirm);
    setErrors(found);
    if (found.password || found.confirm) return;
    reset.run(
      () => client.resetPassword(id, otp, password),
      onSuccess,
      // Jeda dihitung dari pengiriman terakhir, bukan dari saat gagal.
      () => setWait(Math.max(0, RESEND_WAIT - Math.floor((Date.now() - sentAt) / 1000))),
    );
  }

  // Kode tidak berlaku lagi: tawarkan kode baru tanpa menghapus isian password.
  const codeDead = reset.error?.code === "EXPIRED" || reset.error?.code === "INVALID";

  return (
    <AuthLayout
      appName={appName}
      title={step === 3 ? "Password baru" : "Lupa password"}
      description={step === 1 ? "Kami kirim kode 6 angka ke email akun Anda." : id}
    >
      {step === 1 && (
        <>
          <ErrorNote>{request.message}</ErrorNote>
          <AuthForm
            onSubmit={() => {
              setMissing(!id);
              if (id) request.run(send, () => goToStep2(RESEND_WAIT));
            }}
          >
            <Input
              label="Email atau username"
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              error={missing ? "Isi email atau username." : undefined}
            />
            <SubmitButton busy={request.busy}>Kirim kode</SubmitButton>
          </AuthForm>
          {request.error?.code === "LOCKED" && (
            // Batas kirim bisa dihabiskan orang lain yang tahu email ini. Kode yang sudah terkirim
            // tetap berlaku, jadi pemilik akun tetap bisa memakainya.
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => {
                const wait = request.error?.retryAfterSec ?? RESEND_WAIT;
                request.reset();
                goToStep2(wait);
              }}
            >
              Saya sudah menerima kode
            </Button>
          )}
        </>
      )}

      {step === 2 && (
        <OtpStep
          submitLabel="Lanjut"
          demoOtp={demoOtp}
          notice="Kalau akunnya terdaftar, kode sudah dikirim."
          wait={wait}
          onVerify={(code) => client.checkResetOtp(id, code)}
          onResend={send}
          onVerified={(code) => {
            setOtp(code);
            reset.clear();
            setStep(3);
          }}
        />
      )}
      {step === 2 && (
        // Salah ketik email/username: kembali ke langkah 1 tanpa memuat ulang halaman.
        <BackButton
          onClick={() => {
            request.reset();
            setStep(1);
          }}
        />
      )}

      {step === 3 && (
        <>
          <ErrorNote>{reset.message}</ErrorNote>
          {codeDead && (
            <ResendButton wait={wait} onResend={send} onSent={() => goToStep2(RESEND_WAIT)} />
          )}
          <AuthForm onSubmit={save}>
            <PasswordInput
              label="Password baru"
              name="new-password"
              autoComplete="new-password"
              hint="Minimal 8 karakter."
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
            />
            <PasswordInput
              label="Ulangi password baru"
              name="confirm-password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              error={errors.confirm}
            />
            <SubmitButton busy={reset.busy}>Simpan password</SubmitButton>
          </AuthForm>
        </>
      )}

      <div className="flex justify-center">
        <Link href="/login" className={linkClass}>
          Kembali ke halaman masuk
        </Link>
      </div>
    </AuthLayout>
  );
}
