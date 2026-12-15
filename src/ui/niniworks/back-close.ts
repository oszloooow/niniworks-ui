"use client";

import { useEffect, useRef } from "react";

/**
 * Tombol Back menutup panel yang terbuka, bukan meninggalkan layar.
 * Tiap panel menambah satu entri riwayat; hanya panel paling atas yang menjawab Back.
 */
interface Entry {
  onPop: () => void;
}

const stack: Entry[] = [];
let skip = 0;
let bound = false;

function pushEntry() {
  // Pertahankan state milik router Next.js supaya Back tidak memuat ulang halaman.
  window.history.pushState({ ...(window.history.state ?? {}), nwOverlay: true }, "");
}

function onPopState() {
  if (skip > 0) {
    skip -= 1;
    return;
  }
  stack[stack.length - 1]?.onPop();
}

/**
 * Selama `open`, Back memanggil `onClose`. Kalau `keepOpen()` bernilai true
 * (ada isian belum disimpan, atau sedang berjalan) entri dipasang lagi supaya
 * Back berikutnya tetap bisa ditangkap dan panel tidak ikut tertutup.
 */
export function useBackClose(open: boolean, onClose: () => void, keepOpen?: () => boolean) {
  const latest = useRef({ onClose, keepOpen });
  useEffect(() => {
    latest.current = { onClose, keepOpen };
  });

  useEffect(() => {
    if (!open) return;
    const entry: Entry = {
      onPop() {
        if (latest.current.keepOpen?.()) pushEntry();
        else stack.splice(stack.indexOf(entry), 1);
        latest.current.onClose();
      },
    };
    pushEntry();
    stack.push(entry);
    if (!bound) {
      window.addEventListener("popstate", onPopState);
      bound = true;
    }
    return () => {
      const i = stack.indexOf(entry);
      if (i < 0) return; // Back sudah mengambil entrinya.
      stack.splice(i, 1);
      skip += 1;
      window.history.back();
    };
  }, [open]);
}
