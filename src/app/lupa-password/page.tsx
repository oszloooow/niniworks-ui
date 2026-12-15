"use client";

import { useRouter } from "next/navigation";
import { demoAuth, DEMO_OTP } from "@/components/demo-auth";
import { ForgotPasswordScreen } from "@/ui/niniworks/auth/forgot-password-screen";
import { useToast } from "@/ui/niniworks/toast";

export default function ForgotPasswordDemoPage() {
  const router = useRouter();
  const { toast } = useToast();
  return (
    <ForgotPasswordScreen
      client={demoAuth}
      appName="Niniworks UI"
      demoOtp={DEMO_OTP}
      onSuccess={() => {
        toast({ title: "Password diganti", description: "Silakan masuk dengan password baru." });
        router.push("/login");
      }}
    />
  );
}
