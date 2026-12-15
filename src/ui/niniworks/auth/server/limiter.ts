/**
 * Pembatas percobaan di memori (cukup untuk satu proses PM2; hilang saat restart).
 * Hanya untuk server.
 */
export interface Limiter {
  /** Mencatat satu percobaan. `ok: false` berarti ditahan; percobaan yang ditahan tidak dicatat. */
  take(key: string): { ok: boolean; retryAfterSec: number };
  reset(key: string): void;
}

export function createLimiter(opts: { max: number; windowMs: number; now?: () => number }): Limiter {
  const now = opts.now ?? Date.now;
  const hits = new Map<string, number[]>();
  let lastSweep = now();

  // Buang kunci yang sudah kosong supaya peta tidak membesar tanpa batas.
  function sweep(t: number) {
    if (t - lastSweep < opts.windowMs && hits.size < 10_000) return;
    lastSweep = t;
    for (const [k, list] of hits) {
      if (list.length === 0 || t - list[list.length - 1] >= opts.windowMs) hits.delete(k);
    }
  }

  return {
    take(key) {
      const t = now();
      sweep(t);
      const list = (hits.get(key) ?? []).filter((h) => t - h < opts.windowMs);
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
