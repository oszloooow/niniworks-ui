/**
 * Teks galat untuk terminal atau log: kode dan pesan berlapis (Drizzle membungkus galat driver
 * di `cause`), tanpa data pribadi. Parameter query Drizzle ("params: ...") dibuang, alamat email
 * dan nilai di `redact` disamarkan. Untuk skrip (seed) dan catatan server, bukan untuk layar.
 */
export function describeError(e: unknown, redact: string[] = []): string {
  const parts: string[] = [];
  for (let c: unknown = e; c instanceof Error && parts.length < 4; c = c.cause) {
    const code = (c as { code?: unknown }).code;
    // Drizzle mencetak nilai yang dikirim ("params: id,nama,email,...") di pesannya.
    const message = c.message.replace(/\bparams:[^\n]*/gi, "params: [disembunyikan]");
    parts.push(typeof code === "string" ? `${code}: ${message}` : message);
  }
  let text = parts.join(" <- ") || String(e);
  for (const value of redact) {
    if (value) text = text.split(value).join("***").replace(new RegExp(escapeRe(value), "gi"), "***");
  }
  return text.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "***@***").replace(/\s*\n\s*/g, " ");
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
