import nodemailer from "nodemailer";
import type { renderEmail } from "./templates";

export type Mailer = (
  to: string,
  mail: ReturnType<typeof renderEmail>,
) => Promise<{ sent: boolean; error?: string }>;

/**
 * Pengirim email SMTP. Tidak pernah melempar error.
 * Hanya untuk server (jangan diimpor dari komponen klien).
 * SMTP_USER juga dipakai sebagai alamat pengirim (From), jadi harus alamat email lengkap.
 * Tanpa SMTP_USER atau SMTP_HOST: hasilnya "Email belum aktif." tanpa log.
 * Hanya bila NODE_ENV (dari parameter env) persis "development", isi email
 * (termasuk kode) dicetak ke log. Kode, password, dan token tidak pernah dicatat selain itu.
 */
// Hanya ASCII aman: bagian lokal atom RFC 5322 tanpa titik dua, kurung, kutip, spasi, NUL, U+0085.
const TO_RE = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+$/;
const FAIL = { sent: false, error: "Email gagal dikirim." };

export function createMailer(env: Record<string, string | undefined> = process.env): Mailer {
  return async (to, mail) => {
    try {
      if (typeof to !== "string" || !TO_RE.test(to)) return { ...FAIL };
      if (!env.SMTP_USER || !env.SMTP_HOST) {
        if (env.NODE_ENV === "development") {
          console.log(`[email lokal] ke ${to}\n${mail.subject}\n${mail.text}`);
        }
        return { sent: false, error: "Email belum aktif." };
      }
      const port = Number(env.SMTP_PORT) || 465;
      const transport = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port,
        secure: port === 465,
        requireTLS: port !== 465,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
      });
      const fromName = (env.SMTP_FROM_NAME ?? "").replace(/[\r\n"<>]/g, "");
      const subject = mail.subject.replace(/[\r\n]+/g, " ");
      await transport.sendMail({
        from: fromName ? `"${fromName}" <${env.SMTP_USER}>` : env.SMTP_USER,
        to,
        subject,
        text: mail.text,
        html: mail.html,
      });
      return { sent: true };
    } catch (e) {
      // Hanya kode galat; pesan bisa memuat alamat atau kredensial.
      const code = (e as { code?: unknown })?.code;
      console.error(`[email] gagal kirim${typeof code === "string" ? ` (${code})` : ""}`);
      return { ...FAIL };
    }
  };
}
