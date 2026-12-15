"use client";

import { useState } from "react";
import { DemoShell } from "@/components/DemoShell";
import { Button, Drawer, PageHeader } from "@/ui/niniworks";

export default function KioskPage() {
  const [open, setOpen] = useState(false);
  return (
    <DemoShell profile="kiosk" pageTitle="Kasir" breadcrumbs={[{ label: "Beranda", href: "/" }, { label: "Kasir" }]}>
      <PageHeader title="Layar Kasir" description="Profil kiosk: tanpa breadcrumb, tombol Back menutup panel." />
      <Button onClick={() => setOpen(true)}>Buka panel</Button>
      <Drawer open={open} onClose={() => setOpen(false)} title="Panel pesanan">
        <p className="text-sm text-ink-muted">Pesanan meja 4.</p>
      </Drawer>
    </DemoShell>
  );
}
