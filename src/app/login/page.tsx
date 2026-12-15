"use client";

import { useRouter } from "next/navigation";
import { demoAuth, demoGoogle, DEMO_OTP } from "@/components/demo-auth";
import { LoginScreen } from "@/ui/niniworks/auth/login-screen";
import { safeNext } from "@/ui/niniworks/auth/rules";
import { useToast } from "@/ui/niniworks/toast";

export default function LoginDemoPage() {
  const router = useRouter();
  const { toast } = useToast();

  function enter(role: string) {
    toast({ title: "Login demo berhasil", description: `Masuk sebagai peran ${role}.` });
    router.push(safeNext(new URLSearchParams(window.location.search).get("next")));
  }

  return (
    <LoginScreen
      client={demoAuth}
      appName="Niniworks UI"
      onSuccess={() => enter("Owner")}
      allowRegister
      demoOtp={DEMO_OTP}
      onGoogle={async () => {
        await demoGoogle();
        toast({ title: "Masuk dengan Google", description: "Ini hanya contoh.", tone: "info" });
      }}
      demoRoles={["Owner", "Kasir"].map((role) => ({ label: role, onClick: () => enter(role) }))}
    />
  );
}
