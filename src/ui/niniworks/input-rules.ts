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
