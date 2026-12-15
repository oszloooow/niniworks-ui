/** Aturan isian murni (tanpa React), gaya id-ID: titik ribuan, koma desimal. */

/** "Rp 1.500.000,00" -> 1500000. Rupiah selalu bulat; sen dibuang. null jika kosong. */
export function parseMoney(raw: string, opts?: { allowNegative?: boolean }): number | null {
  const digits = raw.split(",")[0].replace(/\D/g, "");
  if (!digits) return null;
  const value = Number(digits);
  // Minus hanya dihitung bila ada di depan angka ("Rp 5.000,-" bukan minus).
  return opts?.allowNegative && value !== 0 && /^\D*-/.test(raw) ? -value : value;
}

/** "1.234,5" -> 1234.5. Tidak menerima minus. null jika kosong. */
export function parseDecimal(raw: string): number | null {
  const [bulat, ...sisa] = raw.split(",");
  const int = bulat.replace(/\D/g, "");
  const frac = sisa.join("").replace(/\D/g, "");
  return int || frac ? Number(`${int || "0"}.${frac || "0"}`) : null;
}

export function normalizeEmail(s: string): string {
  return s.trim().toLowerCase();
}

/** "0812-3456-789" / "+62 812 ..." -> "628123456789". null jika bukan nomor HP Indonesia. */
export function normalizePhone(s: string): string | null {
  if (/[^\d\s+().-]/.test(s)) return null;
  // Buang awalan 62 dan/atau 0, termasuk salah tulis "+62 0812".
  const lokal = s.replace(/\D/g, "").replace(/^(62)?0?/, "");
  return /^8\d{7,11}$/.test(lokal) ? `62${lokal}` : null;
}

/** Ambil 6 angka pertama, supaya tempelan "12 34-56" tetap masuk. */
export function sanitizeOtp(s: string): string {
  return s.replace(/\D/g, "").slice(0, 6);
}
