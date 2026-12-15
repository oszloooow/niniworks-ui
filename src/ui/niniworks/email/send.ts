import nodemailer from "nodemailer";
import type { renderEmail } from "./templates";

export type Mailer = (
  to: string,
  mail: ReturnType<typeof renderEmail>,
) => Promise<{ sent: boolean; error?: string }>;

/**
 * Pengirim email SMTP. Tidak pernah melempar error.
 * Tanpa SMTP_USER: di produksi hasilnya "Email belum aktif." tanpa log;
 * di lokal isi email (termasuk kode) dicetak ke log untuk pengembangan.
 * Di produksi kode, password, dan token tidak pernah dicatat.
 */
export function createMailer(env: Record<string, string | undefined> = process.env): Mailer {
  return async (to, mail) => {
    try {
      if (!env.SMTP_USER) {
        if (process.env.NODE_ENV === "production") return { sent: false, error: "Email belum aktif." };
        console.log(`[email lokal] ke ${to}\n${mail.subject}\n${mail.text}`);
        return { sent: false, error: "Email belum aktif." };
      }
      const port = Number(env.SMTP_PORT) || 465;
      const transport = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port,
        secure: port === 465,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
      });
      const fromName = (env.SMTP_FROM_NAME ?? "").replace(/[\r\n"<>]/g, "");
      await transport.sendMail({
        from: fromName ? `"${fromName}" <${env.SMTP_USER}>` : env.SMTP_USER,
        to,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
      });
      return { sent: true };
    } catch (e) {
      // Hanya kode galat; pesan bisa memuat alamat atau kredensial.
      const code = (e as { code?: unknown })?.code;
      console.error(`[email] gagal kirim${typeof code === "string" ? ` (${code})` : ""}`);
      return { sent: false, error: "Email gagal dikirim." };
    }
  };
}
