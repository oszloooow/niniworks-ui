"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { demoAuth } from "@/components/demo-auth";
import { SetPasswordScreen } from "@/ui/niniworks/auth/set-password-screen";
import { useToast } from "@/ui/niniworks/toast";

function Screen() {
  const router = useRouter();
  const { toast } = useToast();
  // Link sekali pakai: /buat-password?token=...
  // "demo" HANYA untuk situs contoh. Di aplikasi asli tulis `?? ""` supaya link tanpa token ditolak.
  const token = useSearchParams().get("token") ?? "demo";
  return (
    <SetPasswordScreen
      client={demoAuth}
      appName="Niniworks UI"
      token={token}
      onSuccess={() => {
        toast({ title: "Password tersimpan", description: "Silakan masuk." });
        router.push("/login");
      }}
    />
  );
}

// useSearchParams perlu Suspense di build statis.
export default function SetPasswordDemoPage() {
  return (
    <Suspense>
      <Screen />
    </Suspense>
  );
}
