/**
 * Pembatas percobaan di memori (cukup untuk satu proses PM2; hilang saat restart).
 * Hanya untuk server. Ini lapisan kedua: pembatas di Nginx/Cloudflare (per IP, per jalur auth)
 * tetap wajib, karena kunci di sini berasal dari masukan pengguna.
 */
export interface Limiter {
  /** Mencatat satu percobaan. `ok: false` berarti ditahan; percobaan yang ditahan tidak dicatat. */
  take(key: string): { ok: boolean; retryAfterSec: number; /** true bila ditolak karena jumlah kunci penuh, bukan karena percobaan berlebih */ full?: boolean };
  reset(key: string): void;
}

export function createLimiter(opts: {
  max: number;
  windowMs: number;
  now?: () => number;
  /** Batas keras jumlah kunci. Lewat batas, kunci baru ditahan (gagal tertutup); kunci lama tetap jalan. */
  maxKeys?: number;
}): Limiter {
  const now = opts.now ?? Date.now;
  const maxKeys = opts.maxKeys ?? 50_000;
  const hits = new Map<string, number[]>();
  let lastSweep = now();

  // Paling sering sekali per jendela (atau tiap detik bila peta penuh), bukan di setiap panggilan.
  function sweep(t: number) {
    const due = t - lastSweep >= opts.windowMs || (hits.size >= maxKeys && t - lastSweep >= 1000);
    if (!due) return;
    lastSweep = t;
    for (const [k, list] of hits) {
      if (list.length === 0 || t - list[list.length - 1] >= opts.windowMs) hits.delete(k);
    }
  }

  return {
    take(key) {
      const t = now();
      sweep(t);
      const known = hits.get(key);
      if (!known && hits.size >= maxKeys) {
        return { ok: false, retryAfterSec: Math.max(1, Math.ceil(opts.windowMs / 1000)), full: true };
      }
      const list = (known ?? []).filter((h) => t - h < opts.windowMs);
      if (list.length >= opts.max) {
        hits.set(key, list);
        return { ok: false, retryAfterSec: Math.max(1, Math.ceil((list[0] + opts.windowMs - t) / 1000)) };
      }
      list.push(t);
      hits.set(key, list);
      return { ok: true, retryAfterSec: 0 };
    },
    reset(key) {
      hits.delete(key);
    },
  };
}
