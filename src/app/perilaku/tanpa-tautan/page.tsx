"use client";

import { DemoShell } from "@/components/DemoShell";
import { PageHeader } from "@/ui/niniworks";

export default function TanpaTautanPage() {
  return (
    <DemoShell
      pageTitle="Pengguna"
      breadcrumbs={[{ label: "Beranda", href: "/" }, { label: "Pengaturan" }, { label: "Pengguna" }]}
    >
      <PageHeader title="Pengguna" description="Induk breadcrumb tanpa alamat." />
    </DemoShell>
  );
}
