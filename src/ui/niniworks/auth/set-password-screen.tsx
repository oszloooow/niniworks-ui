"use client";

import { useState } from "react";
import Link from "next/link";
import { PasswordInput } from "../secret-input";
import { AuthLayout } from "./auth-layout";
import {
  AuthForm,
  ErrorNote,
  linkClass,
  newPasswordErrors,
  SubmitButton,
  useAction,
  type AuthScreenProps,
} from "./shared";

/** Buat password dari link sekali pakai (undangan atau reset oleh admin). */
export function SetPasswordScreen({
  client,
  appName,
  onSuccess,
  token,
}: AuthScreenProps & { token: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const action = useAction();

  function submit() {
    const found = newPasswordErrors(password, confirm);
    setErrors(found);
    if (found.password || found.confirm) return;
    action.run(() => client.setPasswordByToken(token, password), onSuccess);
  }

  return (
    <AuthLayout appName={appName} title="Buat password" description="Dipakai untuk masuk ke akun Anda.">
      <ErrorNote>{token ? action.error?.message : "Link tidak valid. Minta link baru ke admin."}</ErrorNote>
      {token && (
        <AuthForm onSubmit={submit}>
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
          <SubmitButton busy={action.busy}>Simpan password</SubmitButton>
        </AuthForm>
      )}
      <div className="flex justify-center">
        <Link href="/login" className={linkClass}>
          Ke halaman masuk
        </Link>
      </div>
    </AuthLayout>
  );
}
