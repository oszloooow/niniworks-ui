"use client";

import { DemoShell } from "@/components/DemoShell";
import { ForbiddenScreen } from "@/ui/niniworks/pages/system-screen";

export default function ForbiddenPage() {
  return (
    <DemoShell pageTitle="Tidak ada akses">
      <ForbiddenScreen />
    </DemoShell>
  );
}
