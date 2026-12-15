"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { releaseTopBackEntry } from "./back-close";
import { Button } from "./button";
import { copy } from "./copy";
import { Drawer, Modal } from "./overlay";

/**
 * Form di pop-up atau panel samping. Menutup (tombol, klik luar, Esc, Back) saat `dirty`
 * minta konfirmasi dulu. `onSubmit` berjalan sekali; gagal (lempar error) menahan form
 * terbuka dengan pesan errornya, berhasil memanggil `onClose`.
 */
export function FormOverlay({
  open,
  variant,
  title,
  dirty,
  onClose,
  onSubmit,
  submitLabel = copy.save,
  children,
}: {
  open: boolean;
  variant: "modal" | "drawer";
  title: string;
  dirty: boolean;
  onClose: () => void;
  /** Jangan pindah halaman di sini: lakukan di `onClose`, sesudah riwayat panel dilepas. */
  onSubmit: () => Promise<void>;
  submitLabel?: string;
  children: ReactNode;
}) {
  const formId = useId();
  const running = useRef(false);
  const live = useRef({ dirty, busy: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    live.current = { dirty, busy };
  });

  // Ditutup dari mana pun: sisa pesan dan pertanyaan tidak ikut ke pembukaan berikutnya.
  if (!open && (error !== null || asking)) {
    setError(null);
    setAsking(false);
  }

  const lanjutRef = useRef<HTMLButtonElement>(null);
  const prevFocus = useRef<HTMLElement | null>(null);
  const promptId = useId();

  function ask() {
    prevFocus.current = document.activeElement as HTMLElement | null;
    setAsking(true);
  }

  function continueEditing() {
    setAsking(false);
    // Kembalikan fokus ke tempat semula (sesudah bagian form tidak inert lagi).
    setTimeout(() => prevFocus.current?.focus(), 0);
  }

  function requestClose() {
    if (running.current) return;
    if (asking) continueEditing();
    else if (dirty) ask();
    else onClose();
  }

  useEffect(() => {
    if (!asking) return;
    lanjutRef.current?.focus();
    lanjutRef.current?.scrollIntoView({ block: "nearest" });
  }, [asking]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    let ok = false;
    try {
      await onSubmit();
      ok = true;
    } catch (err) {
      setError((err instanceof Error && err.message) || "Gagal menyimpan. Coba lagi.");
    }
    // Riwayat mundur dulu; `onClose` boleh langsung pindah halaman (router.push).
    if (ok) await releaseTopBackEntry();
    running.current = false;
    setBusy(false);
    if (ok) onClose();
  }

  const footer = (
    <>
      <Button variant="secondary" onClick={requestClose} disabled={busy || asking}>
        {copy.cancel}
      </Button>
      <Button type="submit" form={formId} loading={busy} disabled={asking}>
        {submitLabel}
      </Button>
    </>
  );

  const body = (
    <form id={formId} onSubmit={submit} noValidate className="space-y-4">
      {asking && (
        // Konfirmasi di dalam dialog yang sama: dialog kedua di atas dialog modal
        // ditutup sendiri oleh Chromium bila dibuka dari Back atau klik latar.
        <div
          role="alertdialog"
          aria-labelledby={`${promptId}-t`}
          aria-describedby={`${promptId}-d`}
          className="rounded-card border-[1.5px] border-line-strong bg-canvas p-4"
        >
          <p id={`${promptId}-t`} className="text-base font-bold text-ink">
            Buang perubahan?
          </p>
          <p id={`${promptId}-d`} className="mt-1 text-sm text-ink-muted">
            Isian yang sudah diubah belum disimpan dan akan hilang.
          </p>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button ref={lanjutRef} variant="secondary" onClick={continueEditing}>
              Lanjut mengisi
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setAsking(false);
                onClose();
              }}
            >
              Buang
            </Button>
          </div>
        </div>
      )}
      <div inert={asking} className="space-y-4">
        {children}
        {error && (
          <p role="alert" className="break-words text-sm font-semibold text-danger">
            {error}
          </p>
        )}
      </div>
    </form>
  );

  const common = {
    open,
    title,
    onClose: requestClose,
    closeDisabled: busy,
    backCloses: true,
    backKeep: () => live.current.dirty || live.current.busy,
    // Ditutup paksa saat konfirmasi sudah tampil: konfirmasinya tetap, jangan ditutup.
    onForcedClose: () => {
      if (!asking) ask();
    },
    footer,
  };

  return variant === "modal" ? (
    <Modal {...common}>{body}</Modal>
  ) : (
    <Drawer {...common}>{body}</Drawer>
  );
}
