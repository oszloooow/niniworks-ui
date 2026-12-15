"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "./button";
import { Modal } from "./overlay";

/**
 * Konfirmasi untuk hapus atau void, menyebut nama datanya. Selama `onConfirm` berjalan
 * dialog terkunci. Berhasil: `onClose` dipanggil. Gagal (lempar error): tetap terbuka.
 */
export function ConfirmDialog({
  open,
  title,
  itemName,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  itemName: string;
  confirmLabel: string;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}) {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  // Escape ditahan di keydown: kalau hanya ditolak di "cancel", Escape kedua tetap menutup.
  useEffect(() => {
    if (!busy) return;
    const block = (e: KeyboardEvent) => e.key === "Escape" && e.preventDefault();
    document.addEventListener("keydown", block, true);
    return () => document.removeEventListener("keydown", block, true);
  }, [busy]);

  function close() {
    if (running.current) return;
    setFailed(false);
    onClose();
  }

  async function confirm() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setFailed(false);
    let ok = false;
    try {
      await onConfirm();
      ok = true;
    } catch {
      setFailed(true);
    }
    running.current = false;
    setBusy(false);
    if (ok) onClose();
  }

  return (
    <Modal
      open={open}
      onClose={close}
      closeDisabled={busy}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={busy}>
            Batal
          </Button>
          <Button variant="danger" onClick={confirm} loading={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="break-words text-base font-bold text-ink">{itemName}</p>
      {failed && (
        <p role="alert" className="mt-3 font-semibold text-danger">
          Gagal diproses. Coba lagi.
        </p>
      )}
    </Modal>
  );
}
