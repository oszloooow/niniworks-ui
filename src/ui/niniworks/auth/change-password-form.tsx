"use client";

import { useState } from "react";
import { PasswordInput } from "../secret-input";
import type { AuthClient } from "./client";
import { AuthForm, ErrorNote, newPasswordErrors, SubmitButton, useAction } from "./shared";

/** Ganti password dari menu akun. Taruh di dalam Modal atau halaman profil. */
export function ChangePasswordForm({ client, onSuccess }: { client: AuthClient; onSuccess(): void }) {
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ current?: string; password?: string; confirm?: string }>({});
  const action = useAction({ reusable: true });

  function submit() {
    const found = {
      current: current ? undefined : "Isi password lama.",
      ...newPasswordErrors(password, confirm),
    };
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    action.run(
      () => client.changePassword(current, password),
      () => {
        setCurrent("");
        setPassword("");
        setConfirm("");
        onSuccess();
      },
    );
  }

  return (
    <AuthForm onSubmit={submit}>
      <ErrorNote>{action.message}</ErrorNote>
      <PasswordInput
        label="Password lama"
        name="current-password"
        autoComplete="current-password"
        value={current}
        onChange={(e) => setCurrent(e.target.value)}
        error={errors.current}
      />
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
  );
}
