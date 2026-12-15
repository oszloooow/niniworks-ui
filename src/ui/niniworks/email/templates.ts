export type EmailKind =
  | "invite"
  | "verify-otp"
  | "reset-otp"
  | "password-changed"
  | "already-registered"
  | "account-disabled"
  | "account-enabled"
  | "notice";

export interface EmailData {
  appName: string;
  name?: string;
  otp?: string;
  url?: string;
  title?: string;
  body?: string;
  logoUrl?: string;
}

const INK = "#1f1a14";
const BG = "#fbf8f3";
const BTN = "#c2410c";

function esc(v: string): string {
  return v
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Hanya http(s) mutlak yang boleh dirender sebagai link atau gambar. */
function safeUrl(v?: string): string | undefined {
  if (!v) return undefined;
  const s = v.trim();
  if (!/^https?:\/\//i.test(s)) return undefined;
  try {
    return new URL(s).href;
  } catch {
    return undefined;
  }
}

interface Content {
  subject: string;
  title: string;
  lines: string[];
  action?: { label: string };
  showOtp?: boolean;
}

function content(kind: EmailKind, d: EmailData): Content {
  const hi = d.name ? `Halo ${d.name},` : "Halo,";
  switch (kind) {
    case "invite":
      return {
        subject: `Undangan akun ${d.appName}`,
        title: "Akun Anda sudah dibuat",
        lines: [hi, `Anda diundang memakai ${d.appName}. Buat password Anda lewat tombol di bawah. Link berlaku 24 jam dan hanya bisa dipakai sekali.`],
        action: { label: "Buat password" },
      };
    case "verify-otp":
      return {
        subject: `Kode verifikasi ${d.appName}`,
        title: "Verifikasi email Anda",
        lines: [hi, "Masukkan kode ini untuk memverifikasi email Anda. Kode berlaku 15 menit. Jangan bagikan kode ini ke siapa pun."],
        showOtp: true,
      };
    case "reset-otp":
      return {
        subject: `Kode reset password ${d.appName}`,
        title: "Reset password",
        lines: [hi, "Masukkan kode ini untuk membuat password baru. Kode berlaku 15 menit. Jangan bagikan kode ini ke siapa pun. Kalau bukan Anda yang meminta, abaikan email ini."],
        showOtp: true,
      };
    case "password-changed":
      return {
        subject: `Password ${d.appName} berubah`,
        title: "Password Anda berubah",
        lines: [hi, "Password akun Anda baru saja diubah. Kalau bukan Anda yang melakukannya, segera hubungi admin."],
      };
    case "already-registered":
      return {
        subject: `Email Anda sudah terdaftar di ${d.appName}`,
        title: "Email sudah terdaftar",
        lines: [hi, `Ada yang mencoba mendaftar dengan email ini, tetapi akunnya sudah ada di ${d.appName}. Silakan masuk, atau pakai Lupa password kalau Anda lupa. Kalau bukan Anda, abaikan email ini.`],
        action: d.url ? { label: "Masuk" } : undefined,
      };
    case "account-disabled":
      return {
        subject: `Akun ${d.appName} dinonaktifkan`,
        title: "Akun dinonaktifkan",
        lines: [hi, `Akun Anda di ${d.appName} dinonaktifkan oleh admin. Hubungi admin kalau ini keliru.`],
      };
    case "account-enabled":
      return {
        subject: `Akun ${d.appName} diaktifkan`,
        title: "Akun diaktifkan",
        lines: [hi, `Akun Anda di ${d.appName} sudah diaktifkan lagi. Anda bisa masuk seperti biasa.`],
        action: d.url ? { label: "Masuk" } : undefined,
      };
    case "notice":
      return {
        subject: d.title ? `${d.title} - ${d.appName}` : `Pemberitahuan ${d.appName}`,
        title: d.title ?? "Pemberitahuan",
        lines: [hi, ...(d.body ? [d.body] : [])],
        action: d.url ? { label: "Buka" } : undefined,
      };
  }
}

const oneLine = (v?: string) => (v === undefined ? undefined : v.replace(/[\r\n]+/g, " ").trim());

export function renderEmail(kind: EmailKind, input: EmailData): { subject: string; html: string; text: string } {
  const data: EmailData = { ...input, appName: oneLine(input.appName) ?? "", name: oneLine(input.name), title: oneLine(input.title) };
  const c = content(kind, data);
  c.subject = oneLine(c.subject) ?? "";
  const url = safeUrl(data.url);
  const logo = safeUrl(data.logoUrl);
  const otp = c.showOtp && data.otp ? data.otp : undefined;

  const parts: string[] = [];
  if (logo) parts.push(`<img src="${esc(logo)}" alt="${esc(data.appName)}" height="40" style="display:block;height:40px;margin:0 0 20px">`);
  parts.push(`<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:${INK}">${esc(c.title)}</h1>`);
  for (const l of c.lines) parts.push(`<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:${INK}">${esc(l)}</p>`);
  if (otp) {
    parts.push(`<p style="margin:8px 0 20px;font-size:32px;font-weight:700;letter-spacing:8px;color:${INK}">${esc(otp)}</p>`);
  }
  if (c.action && url) {
    parts.push(
      `<p style="margin:8px 0 20px"><a href="${esc(url)}" style="display:inline-block;background:${BTN};color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 24px;border-radius:8px">${esc(c.action.label)}</a></p>`,
      `<p style="margin:0 0 14px;font-size:13px;line-height:1.5;color:#6b6258">Kalau tombol tidak berfungsi, salin link ini ke browser: ${esc(url)}</p>`,
    );
  }
  const html =
    `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"><title>${esc(c.subject)}</title></head>` +
    `<body bgcolor="${BG}" style="margin:0;padding:24px;background:${BG};color:${INK};font-family:'Plus Jakarta Sans',Arial,sans-serif">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${BG}"><tr><td align="center">` +
    `<table role="presentation" width="520" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:520px"><tr><td bgcolor="#ffffff" style="background:#ffffff;color:${INK};border-radius:12px;padding:32px">${parts.join("")}</td></tr>` +
    `<tr><td align="center" style="padding-top:16px;font-size:12px;color:#6b6258">${esc(data.appName)}</td></tr></table>` +
    `</td></tr></table></body></html>`;

  const text = [
    c.title,
    "",
    ...c.lines,
    ...(otp ? ["", `Kode: ${otp}`] : []),
    ...(c.action && url ? ["", `${c.action.label}: ${url}`] : []),
    "",
    `-- ${data.appName}`,
  ].join("\n");

  return { subject: c.subject, html, text };
}
