"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { Checkbox, Input } from "../form";
import { normalizeEmail } from "../input-rules";
import { PasswordInput } from "../secret-input";
import { AuthLayout } from "./auth-layout";
import {
  AuthForm,
  BackButton,
  ErrorNote,
  linkClass,
  newPasswordErrors,
  OtpStep,
  RESEND_WAIT,
  SubmitButton,
  useAction,
  type AuthScreenProps,
} from "./shared";

interface Errors {
  name?: string;
  email?: string;
  password?: string;
  confirm?: string;
  terms?: string;
}

export function RegisterScreen({
  client,
  appName,
  onSuccess,
  demoOtp,
  termsHref = "/syarat",
  privacyHref = "/privasi",
}: AuthScreenProps & {
  /** Halaman syarat dan ketentuan (templat: pages/legal-screen.tsx). */
  termsHref?: string;
  /** Halaman kebijakan privasi. */
  privacyHref?: string;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [registered, setRegistered] = useState("");
  const register = useAction();
  const termsId = useId();

  function submit() {
    const data = { name: name.trim(), email: normalizeEmail(email), password };
    const found: Errors = {
      name: data.name ? undefined : "Isi nama.",
      email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email) ? undefined : "Isi alamat email yang benar.",
      ...newPasswordErrors(password, confirm),
      terms: agreed ? undefined : "Setujui syarat dan ketentuan dulu.",
    };
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    register.run(
      () => client.register(data),
      () => setRegistered(data.email),
    );
  }

  if (registered) {
    return (
      <AuthLayout appName={appName} title="Verifikasi email" description={registered}>
        <OtpStep
          submitLabel="Verifikasi"
          demoOtp={demoOtp}
          notice="Masukkan kode 6 angka yang dikirim ke email Anda."
          wait={RESEND_WAIT}
          onVerify={(otp) => client.verifyEmail(registered, otp)}
          onResend={() => client.resendVerification(registered)}
          onVerified={onSuccess}
        />
        <BackButton
          onClick={() => {
            setRegistered("");
            register.reset();
          }}
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout appName={appName} title="Daftar" description="Buat akun baru.">
      <ErrorNote>{register.message}</ErrorNote>
      <AuthForm onSubmit={submit}>
        <Input
          label="Nama"
          name="name"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />
        <Input
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        <PasswordInput
          label="Password"
          name="new-password"
          autoComplete="new-password"
          hint="Minimal 8 karakter."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <PasswordInput
          label="Ulangi password"
          name="confirm-password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm}
        />
        <div>
          <Checkbox
            label={
              <>
                Saya setuju dengan{" "}
                {/* Tab baru: isian form tidak hilang saat membaca. */}
                <Link href={termsHref} target="_blank" rel="noopener" className="font-bold text-accent-strong underline underline-offset-4">
                  syarat dan ketentuan
                </Link>{" "}
                serta{" "}
                <Link href={privacyHref} target="_blank" rel="noopener" className="font-bold text-accent-strong underline underline-offset-4">
                  kebijakan privasi
                </Link>
                .
              </>
            }
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            aria-invalid={errors.terms ? true : undefined}
            aria-describedby={errors.terms ? termsId : undefined}
          />
          <ErrorNote id={termsId}>{errors.terms}</ErrorNote>
        </div>
        <SubmitButton busy={register.busy}>Daftar</SubmitButton>
      </AuthForm>
      <p className="text-center text-sm text-ink-muted">
        Sudah punya akun?{" "}
        <Link href="/login" className={linkClass}>
          Masuk
        </Link>
      </p>
    </AuthLayout>
  );
}
