import type { Metadata } from "next";
import { jakarta } from "@/ui/niniworks/fonts";
import { ToastProvider } from "@/ui/niniworks/toast";
import "./globals.css";

export const metadata: Metadata = {
  title: "Niniworks UI — Sistem Desain & Template",
  description:
    "Bahasa visual resmi Niniworks: Plus Jakarta Sans, aksen oranye yang bisa diganti per klien, responsif tanpa scroll horizontal.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={`${jakarta.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
