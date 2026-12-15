/*
 * Aturan izin. Fungsi `can*` dan `deactivateBlock` dipakai layar untuk MENYEMBUNYIKAN tombol.
 * Itu bukan pengamanan. Fungsi `assert*` adalah penjaga untuk server: setiap aksi server
 * aplikasi (undang pengguna, nonaktifkan, ubah peran) WAJIB memanggilnya dengan data dari
 * database dan sesi, bukan dari kiriman klien. Alur `createAccount` dan `setActive` di
 * auth/server/flows.ts sendiri tidak memeriksa pelaku; lihat actions.template.ts.
 */

export interface ManagedUser {
  id: string;
  role: string;
  active: boolean;
}

/** Peran admin: yang boleh mengelola akun. */
export const ADMIN_ROLE = "admin";

const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

/**
 * Apakah `role` punya `permission`? Peran atau izin yang tidak dikenal ditolak.
 * `"*"` mengizinkan semua izin yang tidak kosong.
 */
export function can(roles: Record<string, string[]>, role: string, permission: string): boolean {
  if (!role || !permission) return false;
  if (!has(roles, role)) return false;
  const granted = roles[role];
  if (!Array.isArray(granted)) return false;
  return granted.includes("*") || granted.includes(permission);
}

/** Admin aktif terakhir? (Akun ini tidak boleh dinonaktifkan atau diturunkan perannya.) */
export function isLastActiveAdmin(users: ManagedUser[], id: string): boolean {
  const target = users.find((u) => u.id === id);
  if (!target || target.role !== ADMIN_ROLE || !target.active) return false;
  return !users.some((u) => u.role === ADMIN_ROLE && u.active && u.id !== id);
}

export type DeactivateBlock = "missing" | "self" | "actor" | "inactive" | "last-admin";

/** Alasan `actorId` tidak boleh menonaktifkan `targetId`, atau `null` bila boleh. */
export function deactivateBlock(users: ManagedUser[], actorId: string, targetId: string): DeactivateBlock | null {
  const actor = users.find((u) => u.id === actorId);
  const target = users.find((u) => u.id === targetId);
  if (!actor || !target) return "missing";
  if (actorId === targetId) return "self";
  if (actor.role !== ADMIN_ROLE || !actor.active) return "actor";
  if (!target.active) return "inactive";
  if (isLastActiveAdmin(users, targetId)) return "last-admin";
  return null;
}

/** Bolehkah `actorId` menonaktifkan `targetId`? Hanya untuk tampilan; server pakai `assertCanDeactivate`. */
export function canDeactivate(users: ManagedUser[], actorId: string, targetId: string): boolean {
  return deactivateBlock(users, actorId, targetId) === null;
}

const DEACTIVATE_MESSAGE: Record<DeactivateBlock, string> = {
  missing: "Akun tidak ditemukan.",
  self: "Anda tidak bisa menonaktifkan akun sendiri.",
  actor: "Hanya admin aktif yang bisa menonaktifkan akun.",
  inactive: "Akun ini sudah nonaktif.",
  "last-admin": "Admin aktif terakhir tidak bisa dinonaktifkan. Jadikan akun lain admin dulu.",
};

/** Penjaga server: lempar Error berpesan aman bila tidak boleh. `users` harus dari database. */
export function assertCanDeactivate(users: ManagedUser[], actorId: string, targetId: string): void {
  const block = deactivateBlock(users, actorId, targetId);
  if (block) throw new Error(DEACTIVATE_MESSAGE[block]);
}

/** Peringkat peran: daftar dari yang terendah ke tertinggi, mis. ["kasir", "manajer", "admin"]. */
export type RoleRank = readonly string[];

/** Boleh memberi `targetRole`? Hanya peran setara atau di bawah peran sendiri; peran tak dikenal ditolak. */
export function canAssignRole(rank: RoleRank, actorRole: string, targetRole: string): boolean {
  const a = rank.indexOf(actorRole);
  const t = rank.indexOf(targetRole);
  return a >= 0 && t >= 0 && t <= a;
}

/** Peran yang boleh dipilih `actorRole`. Untuk daftar pilihan; server memeriksa ulang dengan `assertCanAssignRole`. */
export function assignableRoles(rank: RoleRank, actorRole: string): string[] {
  return rank.filter((r) => canAssignRole(rank, actorRole, r));
}

/** Penjaga server untuk undangan dan perubahan peran. */
export function assertCanAssignRole(rank: RoleRank, actorRole: string, targetRole: string): void {
  if (rank.indexOf(targetRole) < 0 || rank.indexOf(actorRole) < 0) throw new Error("Peran tidak dikenal.");
  if (!canAssignRole(rank, actorRole, targetRole)) {
    throw new Error("Anda tidak bisa memberi peran yang lebih tinggi dari peran Anda.");
  }
}
