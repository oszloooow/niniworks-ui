import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { NiniAuth } from "./auth";

/**
 * Link buat/reset password: berlaku 24 jam, sekali pakai. Disimpan sebagai hash (token mentah
 * hanya ada di link). Satu pengguna punya satu link aktif; link baru membatalkan yang lama.
 * Bentuk token: `<userId>.<rahasia>`. Token ada di fragmen URL (#token=), bukan query, supaya tidak
 * tercatat di log akses server atau terkirim lewat Referer; halaman membacanya dari location.hash.
 */
const PREFIX = "password-link:";
const TTL_MS = 24 * 60 * 60 * 1000;

const sha = (v: string) => createHash("sha256").update(v).digest("hex");

function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// Pembuatan link per pengguna dijalankan berurutan dalam proses ini: dua panggilan serentak
// (klik ganda "kirim ulang undangan") tidak meninggalkan dua link hidup; yang terakhir menang.
// Antarproses, consumePasswordLink tetap hanya menerima baris terbaru dan menghapus sisanya.
const linkQueues = new Map<string, Promise<unknown>>();

export function createPasswordLink(auth: NiniAuth, userId: string): Promise<{ url: string; expiresAt: Date }> {
  const prev = linkQueues.get(userId) ?? Promise.resolve();
  const run = prev.then(() => issuePasswordLink(auth, userId), () => issuePasswordLink(auth, userId));
  const tail = run.catch(() => undefined);
  linkQueues.set(userId, tail);
  void tail.then(() => {
    if (linkQueues.get(userId) === tail) linkQueues.delete(userId);
  });
  return run;
}

async function issuePasswordLink(auth: NiniAuth, userId: string): Promise<{ url: string; expiresAt: Date }> {
  const ia = (await auth.$context).internalAdapter;
  if (!(await ia.findUserById(userId))) throw new Error("Akun tidak ditemukan.");
  const secret = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + TTL_MS);
  await ia.deleteVerificationByIdentifier(PREFIX + userId);
  await ia.createVerificationValue({ identifier: PREFIX + userId, value: sha(secret), expiresAt });
  const url = `${auth.nini.baseURL}/buat-password#token=${encodeURIComponent(`${userId}.${secret}`)}`;
  return { url, expiresAt };
}

/**
 * Memakai link: mengembalikan id pengguna dan menghanguskan link, atau null bila token salah,
 * sudah dipakai, atau kedaluwarsa. `restore` memulihkan link bila langkah berikutnya gagal.
 */
export async function consumePasswordLink(
  auth: NiniAuth,
  token: unknown,
): Promise<{ userId: string; restore: () => Promise<void> } | null> {
  if (typeof token !== "string" || token.length > 300) return null;
  const dot = token.lastIndexOf(".");
  if (dot < 1) return null;
  const userId = token.slice(0, dot);
  const secret = token.slice(dot + 1);
  const ia = (await auth.$context).internalAdapter;
  const identifier = PREFIX + userId;
  const row = await ia.findVerificationValue(identifier);
  // Token salah tidak boleh menghanguskan link yang asli.
  if (!row || !sameHash(sha(secret), row.value)) return null;
  const consumed = await ia.consumeVerificationValue(identifier);
  if (!consumed || consumed.value !== row.value || consumed.expiresAt.getTime() <= Date.now()) return null;
  return {
    userId,
    restore: async () => {
      await ia.createVerificationValue({ identifier, value: consumed.value, expiresAt: consumed.expiresAt });
    },
  };
}
