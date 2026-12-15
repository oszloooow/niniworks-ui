"use client";

import { DemoShell } from "@/components/DemoShell";
import { demoAuth } from "@/components/demo-auth";
import { ProfileScreen } from "@/ui/niniworks/pages/profile-screen";

export default function ProfilPage() {
  return (
    <DemoShell pageTitle="Profil">
      <ProfileScreen
        name="Owner Demo"
        email="owner@toko.id"
        roleLabel="Admin"
        client={demoAuth}
        onSaveName={() => new Promise((r) => setTimeout(r, 300))}
      />
    </DemoShell>
  );
}
