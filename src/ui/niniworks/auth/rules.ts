/** Aturan auth murni (tanpa React), dipakai layar dan server. */

export function passwordError(password: string, confirm?: string): string | null {
  if (password.length < 8) return "Password minimal 8 karakter.";
  if (confirm !== undefined && confirm !== password) return "Konfirmasi password tidak sama.";
  return null;
}

/** Hanya alamat di aplikasi sendiri. Selain itu (termasuk masukan bukan teks) kembali ke "/". */
export function safeNext(next: unknown): string {
  // Bisa datang dari searchParams (string | string[]) atau kiriman klien: hanya teks yang diterima.
  if (typeof next !== "string") return "/";
  // Browser membaca "\" sebagai "/" dan membuang tab/baris baru, jadi "/\t/x" = "//x".
  if (!next || !next.startsWith("/") || /[\\\x00-\x1f]/.test(next)) return "/";
  const base = "http://x.invalid";
  try {
    // Periksa hasil setelah dinormalkan: "/..//x" menjadi "//x", yaitu host lain.
    const url = new URL(next, base);
    if (url.origin !== base || url.pathname.startsWith("//")) return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}
