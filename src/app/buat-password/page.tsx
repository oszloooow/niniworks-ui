"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { demoAuth } from "@/components/demo-auth";
import { SetPasswordScreen } from "@/ui/niniworks/auth/set-password-screen";
import { useToast } from "@/ui/niniworks/toast";

const noop = () => () => {};
// Dibaca saat modul dimuat, sebelum layar membuang fragmen dari alamat. Dihapus begitu halaman
// memegangnya, supaya tidak tertinggal di memori selama tab terbuka.
const fromHash = () => (typeof window !== "undefined" && window.location.hash.startsWith("#token=") ? window.location.hash : "");
let captured = fromHash();
function readHash() {
  captured = fromHash() || captured;
  return captured || (typeof window === "undefined" ? "" : window.location.hash);
}

/** Token dari fragmen (#token=...) atau null bila tak ada. Fragmen tidak dikirim ke server, jadi tidak masuk log akses. */
function useHashToken(): string | null {
  const hash = useSyncExternalStore(noop, readHash, () => "");
  const m = /^#token=(.*)$/.exec(hash);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return "";
  }
}

export default function SetPasswordDemoPage() {
  const router = useRouter();
  const { toast } = useToast();
  const raw = useHashToken();
  // Dipegang di state: sesudah dibaca, variabel modul dikosongkan dan fragmen dibuang dari alamat.
  const [taken, setTaken] = useState<string | null>(null);
  if (raw !== null && raw !== taken) setTaken(raw);
  useEffect(() => {
    if (taken !== null) captured = "";
  }, [taken]);
  // "demo" HANYA untuk situs contoh. Di aplikasi asli tulis `taken ?? ""` supaya link tanpa token ditolak.
  const token = taken ?? raw ?? "demo";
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
