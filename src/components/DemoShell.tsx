"use client";

import { useState, type ReactNode } from "react";
import {
  BarChart3,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  LogIn,
  Palette,
  Table2,
} from "lucide-react";
import { demoAuth } from "@/components/demo-auth";
import { AppShell, type NavItem } from "@/ui/niniworks/app-shell";
import { ChangePasswordForm } from "@/ui/niniworks/auth/change-password-form";
import { cn } from "@/ui/niniworks/cn";
import type { Crumb } from "@/ui/niniworks/breadcrumbs";
import { Modal, type ShellProfile } from "@/ui/niniworks/overlay";
import { useToast } from "@/ui/niniworks/toast";

const ACCENTS = [
  // nini-ignore: demo ganti aksen menulis --nw-accent, butuh nilai warna mentah
  { name: "Niniworks", hex: "#ff6a00" },
  // nini-ignore: demo ganti aksen menulis --nw-accent, butuh nilai warna mentah
  { name: "Emerald", hex: "#059669" },
  // nini-ignore: demo ganti aksen menulis --nw-accent, butuh nilai warna mentah
  { name: "Biru", hex: "#2563eb" },
  // nini-ignore: demo ganti aksen menulis --nw-accent, butuh nilai warna mentah
  { name: "Indigo", hex: "#4f46e5" },
];

const NAV_ITEMS: NavItem[] = [
  {
    key: "beranda",
    group: "Utama",
    label: "Beranda",
    href: "/",
    icon: <LayoutDashboard />,
    primary: true,
  },
  {
    key: "data",
    group: "Operasional",
    badge: 3,
    label: "Tabel Data",
    href: "/data",
    icon: <Table2 />,
    primary: true,
  },
  {
    key: "form",
    group: "Operasional",
    label: "Form",
    href: "/form",
    icon: <FileSpreadsheet />,
    primary: true,
  },
  {
    key: "dashboard",
    group: "Operasional",
    label: "Dashboard",
    href: "/dashboard",
    icon: <BarChart3 />,
  },
  {
    key: "laporan",
    group: "Operasional",
    label: "Laporan",
    href: "/laporan",
    icon: <FileText />,
  },
  {
    key: "tokens",
    group: "Referensi",
    label: "Komponen",
    href: "/tokens",
    icon: <Palette />,
    primary: true,
  },
  {
    key: "login",
    group: "Referensi",
    label: "Contoh Login",
    href: "/login",
    icon: <LogIn />,
  },
];

const NOTIFICATIONS = [
  { id: "1", title: "Stok semen hampir habis", href: "/data", read: false },
  { id: "2", title: "Pengajuan dana menunggu persetujuan", read: false },
  { id: "3", title: "Laporan minggu lalu sudah dikirim", read: true },
];

export function DemoShell({
  children,
  breadcrumbs,
  profile,
  pageTitle,
}: {
  children: ReactNode;
  breadcrumbs?: Crumb[];
  profile?: ShellProfile;
  pageTitle?: string;
}) {
  // nini-ignore: demo ganti aksen menulis --nw-accent, butuh nilai warna mentah
  const [accent, setAccent] = useState("#ff6a00");
  const [changingPassword, setChangingPassword] = useState(false);
  const { toast } = useToast();
  const demo = (title: string) => () => toast({ title, description: "Ini hanya contoh." });

  function applyAccent(hex: string) {
    setAccent(hex);
    if (typeof document !== "undefined") {
      // Aksen bawaan = tanpa override, supaya tombol kembali persis #c2410c.
      const root = document.documentElement.style;
      if (hex === ACCENTS[0].hex) root.removeProperty("--nw-accent");
      else root.setProperty("--nw-accent", hex);
    }
  }

  return (
    <AppShell
      appName="Niniworks UI"
      appSubtitle="Template & Registry"
      logoSrc="/brand/niniworks-logo-orange.png"
      navItems={NAV_ITEMS}
      breadcrumbs={breadcrumbs}
      profile={profile}
      pageTitle={pageTitle}
      topRight={
        <div
          className="hidden items-center gap-1.5 rounded-full border border-line bg-canvas px-2.5 py-1 sm:flex"
          aria-label="Uji warna aksen klien"
        >
          <span className="hidden text-[11px] font-semibold text-ink-subtle sm:inline">
            Aksen:
          </span>
          {ACCENTS.map((a) => (
            // nini-ignore: bulatan contoh warna 20px khusus demo, bukan tombol aksi aplikasi
            <button
              key={a.hex}
              type="button"
              onClick={() => applyAccent(a.hex)}
              title={`Uji aksen ${a.name} (${a.hex})`}
              aria-label={`Uji aksen ${a.name}`}
              aria-pressed={accent === a.hex}
              style={{ backgroundColor: a.hex }}
              className={cn(
                "h-5 w-5 rounded-full transition-transform",
                accent === a.hex
                  ? "scale-110 ring-2 ring-ink ring-offset-2"
                  : "opacity-75 hover:opacity-100",
              )}
            />
          ))}
        </div>
      }
      notifications={NOTIFICATIONS}
      account={{
        name: "Owner Demo",
        role: "Owner",
        onProfile: demo("Profil"),
        onChangePassword: () => setChangingPassword(true),
        onLogout: demo("Keluar"),
      }}
    >
      {children}
      <Modal open={changingPassword} onClose={() => setChangingPassword(false)} title="Ganti password">
        <ChangePasswordForm
          client={demoAuth}
          onSuccess={() => {
            setChangingPassword(false);
            toast({ title: "Password diganti" });
          }}
        />
      </Modal>
    </AppShell>
  );
}
