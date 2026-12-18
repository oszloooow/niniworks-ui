"use client";

import { LayoutDashboard } from "lucide-react";
import { AppShell, Button, PageHeader, useToast, type NavItem } from "@/ui/niniworks";

const NAV: NavItem[] = [{ key: "beranda", label: "Beranda", href: "/", icon: <LayoutDashboard />, primary: true }];

/** Halaman uji: aplikasi yang menaruh tombol Keluar di `userBadge`, atau memakai menu akun tanpa ganti password. */
export default function KeluarPage() {
  const { toast } = useToast();
  return (
    <AppShell
      appName="Uji Keluar"
      logoSrc="/brand/niniworks-logo-orange.png"
      navItems={NAV}
      account={{ name: "Owner Demo", role: "Owner", onLogout: () => toast({ title: "Sudah keluar" }) }}
      userBadge={
        <Button variant="secondary" onClick={() => toast({ title: "Sudah keluar" })}>
          Keluar
        </Button>
      }
    >
      <PageHeader title="Uji keluar" />
    </AppShell>
  );
}
