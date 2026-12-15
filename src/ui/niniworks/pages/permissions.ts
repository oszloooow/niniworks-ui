/*
 * Aturan izin. Ini hanya untuk MENYEMBUNYIKAN tombol dan menu di layar.
 * Server tetap wajib memeriksa izin dan aturan yang sama di setiap aksi:
 * menyembunyikan tombol bukan pengamanan.
 */

export interface ManagedUser {
  id: string;
  role: string;
  active: boolean;
}

/** Peran admin: yang boleh mengelola akun. */
export const ADMIN_ROLE = "admin";

/**
 * Apakah `role` punya `permission`? Peran atau izin yang tidak dikenal ditolak.
 * `"*"` mengizinkan semua izin yang tidak kosong.
 */
export function can(roles: Record<string, string[]>, role: string, permission: string): boolean {
  if (!role || !permission) return false;
  if (!Object.prototype.hasOwnProperty.call(roles, role)) return false;
  const granted = roles[role];
  if (!Array.isArray(granted)) return false;
  return granted.includes("*") || granted.includes(permission);
}

/**
 * Bolehkah `actorId` menonaktifkan `targetId`? Tidak untuk akun sendiri, akun yang
 * sudah nonaktif, atau admin aktif terakhir; pelaku harus admin aktif.
 */
export function canDeactivate(users: ManagedUser[], actorId: string, targetId: string): boolean {
  const actor = users.find((u) => u.id === actorId);
  const target = users.find((u) => u.id === targetId);
  if (!actor || !target) return false;
  if (actorId === targetId) return false;
  if (actor.role !== ADMIN_ROLE || !actor.active) return false;
  if (!target.active) return false;
  if (target.role === ADMIN_ROLE) {
    const otherActiveAdmins = users.filter((u) => u.role === ADMIN_ROLE && u.active && u.id !== targetId);
    if (otherActiveAdmins.length === 0) return false;
  }
  return true;
}
