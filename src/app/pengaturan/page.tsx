"use client";

import { DemoShell } from "@/components/DemoShell";
import { SettingsScreen } from "@/ui/niniworks/pages/settings-screen";

export default function PengaturanPage() {
  return (
    <DemoShell pageTitle="Pengaturan Usaha">
      <SettingsScreen
        initial={{ name: "Toko Contoh", address: "Jl. Mawar 12, Bandung" }}
        onSave={async () => {
          const w = window as unknown as { __saves?: number };
          w.__saves = (w.__saves ?? 0) + 1;
          await new Promise((r) => setTimeout(r, 300));
        }}
      />
    </DemoShell>
  );
}
