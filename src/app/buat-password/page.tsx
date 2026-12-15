"use client";

import { useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { demoAuth } from "@/components/demo-auth";
import { SetPasswordScreen } from "@/ui/niniworks/auth/set-password-screen";
import { useToast } from "@/ui/niniworks/toast";

const noop = () => () => {};
// Dibaca saat modul dimuat, sebelum layar membuang fragmen dari alamat; tetap dipegang sesudahnya.
const fromHash = () => (typeof window !== "undefined" && window.location.hash.startsWith("#token=") ? window.location.hash : "");
let captured = fromHash();
function readHash() {
  captured = fromHash() || captured;
  return captured || (typeof window === "undefined" ? "" : window.location.hash);
}

/** Token dari fragmen (#token=...). Fragmen tidak dikirim ke server, jadi tidak masuk log akses. */
function useHashToken(): string {
  const hash = useSyncExternalStore(noop, readHash, () => "");
  const m = /^#token=(.*)$/.exec(hash);
  // "demo" HANYA untuk situs contoh. Di aplikasi asli tulis `m ? ... : ""` supaya link tanpa token ditolak.
  if (!m) return "demo";
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return "";
  }
}

export default function SetPasswordDemoPage() {
  const router = useRouter();
  const { toast } = useToast();
  const token = useHashToken();
  return (
    <>
      {/* Halaman ini memegang token sekali pakai: jangan kirim Referer ke situs lain. */}
      <meta name="referrer" content="no-referrer" />
      <SetPasswordScreen
        client={demoAuth}
        appName="Niniworks UI"
        token={token}
        onSuccess={() => {
          toast({ title: "Password tersimpan", description: "Silakan masuk." });
          router.push("/login");
        }}
      />
    </>
  );
}
