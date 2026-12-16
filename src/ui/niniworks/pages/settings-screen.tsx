"use client";

import { copy, userMessage } from "../copy";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Button } from "../button";
import { PageHeader } from "../card";
import { Input, Textarea } from "../form";
import { FormActions, FormSection } from "../form-kit";
import { useToast } from "../toast";

export interface BusinessSettings {
  name: string;
  address: string;
  /** Alamat gambar logo saat ini, bila ada. */
  logoUrl?: string;
}

const MAX_LOGO = 1024 * 1024;

/**
 * Pengaturan usaha: nama, logo, alamat. Server wajib memeriksa izin dan memeriksa ulang
 * jenis dan ukuran berkas; pemeriksaan di sini hanya untuk pesan yang cepat.
 */
export function SettingsScreen({
  initial,
  canEdit = true,
  onSave,
}: {
  initial: BusinessSettings;
  canEdit?: boolean;
  onSave: (data: { name: string; address: string; logo: File | null }) => Promise<void>;
}) {
  const { toast } = useToast();
  const [name, setName] = useState(initial.name);
  const [address, setAddress] = useState(initial.address);
  const [logo, setLogo] = useState<File | null>(null);
  const [errors, setErrors] = useState<{ name?: string; logo?: string }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  const picked = useMemo(() => (logo ? URL.createObjectURL(logo) : undefined), [logo]);
  useEffect(() => {
    if (!picked) return;
    return () => URL.revokeObjectURL(picked);
  }, [picked]);
  const preview = picked ?? initial.logoUrl;

  function pickLogo(file: File | null) {
    if (file && !file.type.startsWith("image/")) {
      setErrors((e) => ({ ...e, logo: "Pilih berkas gambar (PNG, JPG, atau SVG)." }));
      return;
    }
    if (file && file.size > MAX_LOGO) {
      setErrors((e) => ({ ...e, logo: "Ukuran logo maksimal 1 MB. Perkecil gambarnya, lalu pilih lagi." }));
      return;
    }
    setErrors((e) => ({ ...e, logo: undefined }));
    setLogo(file);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (running.current) return;
    const found = { name: name.trim() ? undefined : "Isi nama usaha.", logo: errors.logo };
    setErrors(found);
    if (found.name || found.logo) return;
    running.current = true;
    setBusy(true);
    setFailure(null);
    try {
      await onSave({ name: name.trim(), address: address.trim(), logo });
      toast({ title: "Pengaturan disimpan" });
    } catch (err) {
      setFailure(userMessage(err, copy.saveFailed));
    }
    running.current = false;
    setBusy(false);
  }

  return (
    <>
      <PageHeader title="Pengaturan Usaha" description="Nama, logo, dan alamat yang tampil di aplikasi dan dokumen." />
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormSection title="Identitas usaha">
          <div className="space-y-4">
            <Input
              label="Nama usaha"
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={errors.name}
              disabled={!canEdit}
              maxLength={100}
            />
            <Textarea
              label="Alamat"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              disabled={!canEdit}
              rows={3}
              maxLength={300}
            />
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              {preview && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="Logo usaha" className="h-16 w-16 shrink-0 rounded-control border border-line object-contain" />
              )}
              <Input
                wrapperClassName="min-w-0 flex-1"
                label="Logo"
                type="file"
                accept="image/png,image/jpeg,image/svg+xml"
                hint="PNG, JPG, atau SVG, maksimal 1 MB."
                error={errors.logo}
                disabled={!canEdit}
                onChange={(e) => pickLogo(e.target.files?.[0] ?? null)}
              />
            </div>
          </div>
        </FormSection>
        {failure && (
          <p role="alert" className="break-words text-sm font-semibold text-danger">
            {failure}
          </p>
        )}
        {canEdit && (
          <FormActions>
            <Button type="submit" loading={busy}>
              Simpan
            </Button>
          </FormActions>
        )}
      </form>
    </>
  );
}
