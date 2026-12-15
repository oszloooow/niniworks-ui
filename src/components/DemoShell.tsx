"use client";

import { useState, type ReactNode } from "react";
import {
  FileSpreadsheet,
  LayoutDashboard,
  LogIn,
  Palette,
  Table2,
} from "lucide-react";
import { AppShell, type NavItem } from "@/ui/niniworks/app-shell";
import { cn } from "@/ui/niniworks/cn";

const ACCENTS = [
  { name: "Niniworks", hex: "#ff6a00" },
  { name: "Emerald", hex: "#059669" },
  { name: "Biru", hex: "#2563eb" },
  { name: "Indigo", hex: "#4f46e5" },
];

const NAV_ITEMS: NavItem[] = [
  {
    key: "beranda",
    label: "Beranda",
    href: "/",
    icon: <LayoutDashboard />,
    primary: true,
  },
  {
    key: "data",
    label: "Tabel Data",
    href: "/data",
    icon: <Table2 />,
    primary: true,
  },
  {
    key: "form",
    label: "Form",
    href: "/form",
    icon: <FileSpreadsheet />,
    primary: true,
  },
  {
    key: "tokens",
    label: "Komponen",
    href: "/tokens",
    icon: <Palette />,
    primary: true,
  },
  {
    key: "login",
    label: "Contoh Login",
    href: "/login",
    icon: <LogIn />,
  },
];

export function DemoShell({ children }: { children: ReactNode }) {
  const [accent, setAccent] = useState("#ff6a00");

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
      topRight={
        <div
          className="flex items-center gap-1.5 rounded-full border border-line bg-canvas px-2.5 py-1"
          aria-label="Uji warna aksen klien"
        >
          <span className="hidden text-[11px] font-semibold text-ink-subtle sm:inline">
            Aksen:
          </span>
          {ACCENTS.map((a) => (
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
      userBadge={
        <div className="flex items-center gap-2.5 rounded-control bg-canvas px-3 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent-strong">
            OW
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-ink">Owner</p>
            <p className="truncate text-[11px] text-ink-subtle">Mode Demo</p>
          </div>
        </div>
      }
    >
      {children}
    </AppShell>
  );
}
