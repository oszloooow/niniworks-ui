"use client";

import { DemoShell } from "@/components/DemoShell";
import { ErrorScreen } from "@/ui/niniworks/pages/system-screen";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <DemoShell pageTitle="Terjadi kesalahan">
      <ErrorScreen onRetry={reset} />
    </DemoShell>
  );
}
