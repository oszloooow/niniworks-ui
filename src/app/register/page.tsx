"use client";

import { useRouter } from "next/navigation";
import { demoAuth, DEMO_OTP } from "@/components/demo-auth";
import { RegisterScreen } from "@/ui/niniworks/auth/register-screen";
import { useToast } from "@/ui/niniworks/toast";

export default function RegisterDemoPage() {
  const router = useRouter();
  const { toast } = useToast();
  return (
    <RegisterScreen
      client={demoAuth}
      appName="Niniworks UI"
      demoOtp={DEMO_OTP}
      onSuccess={() => {
        toast({ title: "Akun aktif", description: "Silakan masuk." });
        router.push("/login");
      }}
    />
  );
}
