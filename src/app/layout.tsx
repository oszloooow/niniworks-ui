import type { Metadata } from "next";
import { jakarta } from "@/ui/niniworks/fonts";
import { readGaya } from "@/ui/niniworks/gaya";
import { ToastProvider } from "@/ui/niniworks/toast";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://template.niniworks.com"),
  title: "Niniworks UI — Sistem Desain & Template",
  description:
    "Bahasa visual resmi Niniworks: Plus Jakarta Sans, aksen oranye yang bisa diganti per klien, responsif tanpa scroll horizontal.",
  openGraph: {
    type: "website",
    url: "https://template.niniworks.com",
    siteName: "Niniworks",
    title: "Niniworks UI — Sistem Desain & Template",
    description:
      "Sistem & aplikasi operasional bisnis Niniworks: responsif di HP, tablet, dan desktop tanpa scroll horizontal.",
    images: [
      {
        url: "/brand/og-image.png",
        width: 1200,
        height: 630,
        alt: "Niniworks — Sistem & Aplikasi Operasional Bisnis",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Niniworks UI — Sistem Desain & Template",
    description:
      "Sistem & aplikasi operasional bisnis Niniworks: responsif tanpa scroll horizontal.",
    images: ["/brand/og-image.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" data-gaya={readGaya(null)} className={`${jakarta.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
