"use client";

import { useState, useSyncExternalStore } from "react";
import { DemoShell } from "@/components/DemoShell";
import { can } from "@/ui/niniworks/pages/permissions";
import { UsersScreen, type UserRow } from "@/ui/niniworks/pages/users-screen";

// Demo: peran dan izin ini contoh. Di aplikasi nyata, server yang menegakkan izin.
const ROLES = { admin: ["*"], kasir: ["penjualan.baca"] };
const ROLE_OPTIONS = [
  { value: "kasir", label: "Kasir" },
  { value: "admin", label: "Admin" },
];

const ROLE_RANK = ["kasir", "admin"];

const INITIAL: UserRow[] = [
  { id: "u1", name: "Owner Demo", email: "owner@toko.id", role: "admin", active: true },
  { id: "u2", name: "Budi Santoso", email: "budi@toko.id", role: "kasir", active: true },
  { id: "u3", name: "Sari Wulandari", email: "sari@toko.id", role: "admin", active: true },
  { id: "u4", name: "Agus Pratama", email: "agus@toko.id", role: "kasir", active: false },
];

// ?skenario=admin-tunggal: hanya satu admin aktif (akun sendiri).
const SINGLE_ADMIN: UserRow[] = [
  { id: "u1", name: "Owner Demo", email: "owner@toko.id", role: "admin", active: true },
  { id: "u2", name: "Budi Santoso", email: "budi@toko.id", role: "kasir", active: true },
  { id: "u3", name: "Sari Wulandari", email: "sari@toko.id", role: "admin", active: false },
];

const wait = () => new Promise((r) => setTimeout(r, 300));

export default function PenggunaPage() {
  // Peran contoh dari ?peran=kasir, dibaca sesudah hidrasi.
  const peran = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get("peran") ?? "admin",
    () => "admin",
  );
  const skenario = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get("skenario"),
    () => null,
  );
  const base = skenario === "admin-tunggal" ? SINGLE_ADMIN : INITIAL;
  const [edited, setEdited] = useState<UserRow[] | null>(null);
  const users = edited ?? base;
  const setUsers = (fn: (list: UserRow[]) => UserRow[]) => setEdited((prev) => fn(prev ?? base));

  return (
    <DemoShell pageTitle="Pengguna dan Peran">
      <UsersScreen
        users={users}
        roles={ROLE_OPTIONS}
        actorId="u1"
        actorRole={peran}
        roleRank={ROLE_RANK}
        canManage={can(ROLES, peran, "pengguna.kelola")}
        onInvite={async (d) => {
          await wait();
          setUsers((list) => [...list, { id: `u${list.length + 1}`, name: d.name, email: d.email, role: d.role, active: true }]);
          // Demo: email belum benar-benar dikirim, jadi link ditampilkan untuk dibagikan.
          return { inviteUrl: "https://toko.niniworks.com/buat-password#token=contoh", emailSent: false };
        }}
        onSetActive={async (id, active) => {
          await wait();
          setUsers((list) => list.map((u) => (u.id === id ? { ...u, active } : u)));
        }}
      />
    </DemoShell>
  );
}
