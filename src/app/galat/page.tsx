"use client";

import { DemoShell } from "@/components/DemoShell";
import { ErrorScreen } from "@/ui/niniworks/pages/system-screen";
import { useToast } from "@/ui/niniworks/toast";

export default function GalatPage() {
  const { toast } = useToast();
  return (
    <DemoShell pageTitle="Terjadi kesalahan">
      <ErrorScreen onRetry={() => toast({ title: "Dicoba lagi", tone: "info" })} />
    </DemoShell>
  );
}
