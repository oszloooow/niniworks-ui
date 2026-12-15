/** Aturan auth murni (tanpa React), dipakai layar dan server. */

export function passwordError(password: string, confirm?: string): string | null {
  if (password.length < 8) return "Password minimal 8 karakter.";
  if (confirm !== undefined && confirm !== password) return "Konfirmasi password tidak sama.";
  return null;
}

/** Hanya alamat di aplikasi sendiri. Selain itu kembali ke "/". */
export function safeNext(next: string | null): string {
  // Browser membaca "\" sebagai "/" dan membuang tab/baris baru, jadi "/\t/x" = "//x".
  if (!next || !next.startsWith("/") || /^\/[/\\]/.test(next) || /[\x00-\x1f]/.test(next)) return "/";
  return next;
}
