import { z } from "zod";

/**
 * Email hanya ASCII dan hanya karakter yang aman untuk SMTP. Sengaja lebih sempit dari RFC:
 * tanpa ':' '(' NUL U+0085, tanda kutip, atau karakter non-ASCII. Dicek sebelum alamat
 * sampai ke mailer (regex penerima di mailer longgar).
 */
const EMAIL_RE =
  /^(?!\.)(?!.*\.\.)[a-z0-9._%+-]{1,64}(?<!\.)@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;

export const emailSchema = z
  .string()
  .max(254)
  .regex(/^[\x21-\x7e]+$/)
  .regex(EMAIL_RE)
  // TLD .invalid dicadangkan (RFC 2606) untuk alamat internal; bukan email asli.
  .refine((v) => !/\.invalid$/.test(v));

export const usernameSchema = z.string().regex(/^(?!.*\.\.)[a-z0-9_][a-z0-9_.]{1,28}[a-z0-9_]$/);

/** Kunci tunggal untuk akun: spasi dibuang dan huruf kecil, supaya " Owner@Toko.ID " = "owner@toko.id". */
export function normalizeIdentifier(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase().slice(0, 254) : "";
}

export type Identifier = { kind: "email" | "username"; value: string } | null;

export function parseIdentifier(raw: unknown): Identifier {
  const value = normalizeIdentifier(raw);
  // Bentuk email internal bukan identitas login: akun username-saja masuk dengan usernamenya.
  if (value.includes("@")) return emailSchema.safeParse(value).success ? { kind: "email", value } : null;
  return usernameSchema.safeParse(value).success ? { kind: "username", value } : null;
}

export const INTERNAL_DOMAIN = "internal.invalid";

/** Akun tanpa email memakai alamat ini; tidak pernah dikirimi apa pun. */
export const internalEmail = (username: string) => `${username}@${INTERNAL_DOMAIN}`;
export const isInternalEmail = (email: string) => email.toLowerCase().endsWith(`@${INTERNAL_DOMAIN}`);
