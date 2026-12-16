"use client";

import { copy, userMessage } from "../copy";
import { useRef, useState, type FormEvent } from "react";
import type { AuthClient } from "../auth/client";
import { ChangePasswordForm } from "../auth/change-password-form";
import { Button } from "../button";
import { PageHeader } from "../card";
import { Input } from "../form";
import { FormActions, FormSection } from "../form-kit";
import { useToast } from "../toast";

/** Profil milik sendiri: ubah nama dan ganti password. Email dan peran hanya dibaca. */
export function ProfileScreen({
  name: initialName,
  email,
  roleLabel,
  client,
  onSaveName,
}: {
  name: string;
  email: string;
  roleLabel: string;
  client: AuthClient;
  onSaveName: (name: string) => Promise<void>;
}) {
  const { toast } = useToast();
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | undefined>();
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (running.current) return;
    if (!name.trim()) return setError("Isi nama.");
    setError(undefined);
    running.current = true;
    setBusy(true);
    setFailure(null);
    try {
      await onSaveName(name.trim());
      toast({ title: "Profil disimpan" });
    } catch (err) {
      setFailure(userMessage(err, copy.saveFailed));
    }
    running.current = false;
    setBusy(false);
  }

  return (
    <>
      <PageHeader title="Profil" description="Data akun Anda dan keamanan masuk." />
      <div className="grid gap-4 lg:grid-cols-2">
        <form onSubmit={submit} noValidate className="min-w-0 space-y-4">
          <FormSection title="Data akun">
            <div className="space-y-4">
              <Input label="Nama" value={name} onChange={(e) => setName(e.target.value)} error={error} maxLength={100} />
              <Input label="Email" value={email} readOnly hint="Email tidak bisa diubah di sini. Hubungi admin." />
              <Input label="Peran" value={roleLabel} readOnly />
            </div>
          </FormSection>
          {failure && (
            <p role="alert" className="break-words text-sm font-semibold text-danger">
              {failure}
            </p>
          )}
          <FormActions>
            <Button type="submit" loading={busy}>
              Simpan
            </Button>
          </FormActions>
        </form>
        <FormSection title="Ganti password" description="Minimal 8 karakter.">
          <ChangePasswordForm client={client} onSuccess={() => toast({ title: "Password diganti" })} />
        </FormSection>
      </div>
    </>
  );
}
