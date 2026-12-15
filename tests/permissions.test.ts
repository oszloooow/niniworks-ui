import { describe, expect, it } from "vitest";
import {
  assertCanAssignRole,
  assertCanDeactivate,
  assignableRoles,
  can,
  canAssignRole,
  canDeactivate,
  deactivateBlock,
  isLastActiveAdmin,
  type ManagedUser,
} from "../src/ui/niniworks/pages/permissions";

const roles = {
  owner: ["*"],
  kasir: ["penjualan.baca", "penjualan.tulis"],
  kosong: [],
};

describe("can", () => {
  it("mengizinkan izin yang terdaftar pada peran", () => {
    expect(can(roles, "kasir", "penjualan.baca")).toBe(true);
  });
  it("menolak izin yang tidak dimiliki peran", () => {
    expect(can(roles, "kasir", "pengguna.kelola")).toBe(false);
    expect(can(roles, "kosong", "penjualan.baca")).toBe(false);
  });
  it("menolak peran yang tidak dikenal, termasuk nama bawaan objek", () => {
    expect(can(roles, "hantu", "penjualan.baca")).toBe(false);
    expect(can(roles, "toString", "penjualan.baca")).toBe(false);
    expect(can(roles, "__proto__", "x")).toBe(false);
    expect(can(roles, "", "x")).toBe(false);
  });
  it('"*" mengizinkan semua izin, tetapi tidak izin kosong', () => {
    expect(can(roles, "owner", "apa.saja")).toBe(true);
    expect(can(roles, "owner", "")).toBe(false);
  });
  it("izin tidak dicocokkan sebagian", () => {
    expect(can(roles, "kasir", "penjualan")).toBe(false);
    expect(can(roles, "kasir", "penjualan.baca.x")).toBe(false);
  });
});

const u = (id: string, role: string, active = true): ManagedUser => ({ id, role, active });

describe("canDeactivate", () => {
  const users = [u("a", "admin"), u("b", "admin"), u("c", "kasir")];
  it("admin tidak bisa menonaktifkan akunnya sendiri", () => {
    expect(canDeactivate(users, "a", "a")).toBe(false);
  });
  it("admin bisa menonaktifkan admin lain selama masih ada admin aktif", () => {
    expect(canDeactivate(users, "a", "b")).toBe(true);
    expect(canDeactivate(users, "a", "c")).toBe(true);
  });
  it("tidak bisa menonaktifkan admin aktif terakhir", () => {
    const solo = [u("a", "admin"), u("b", "admin", false), u("c", "kasir")];
    expect(canDeactivate(solo, "c", "a")).toBe(false);
  });
  it("hanya admin aktif yang boleh menonaktifkan", () => {
    expect(canDeactivate(users, "c", "b")).toBe(false);
    expect(canDeactivate([u("a", "admin", false), u("b", "admin")], "a", "b")).toBe(false);
  });
  it("target atau pelaku tidak dikenal ditolak", () => {
    expect(canDeactivate(users, "a", "zzz")).toBe(false);
    expect(canDeactivate(users, "zzz", "b")).toBe(false);
  });
  it("akun yang sudah nonaktif tidak perlu dinonaktifkan lagi", () => {
    expect(canDeactivate([...users, u("d", "kasir", false)], "a", "d")).toBe(false);
  });
});

describe("assertCanDeactivate", () => {
  const users = [u("a", "admin"), u("b", "admin"), u("c", "kasir")];
  it("lolos bila diizinkan", () => {
    expect(() => assertCanDeactivate(users, "a", "c")).not.toThrow();
  });
  it("melempar pesan Indonesia yang aman untuk tiap penolakan", () => {
    expect(() => assertCanDeactivate(users, "a", "a")).toThrow("Anda tidak bisa menonaktifkan akun sendiri.");
    expect(() => assertCanDeactivate([u("a", "admin"), u("c", "kasir")], "c", "a")).toThrow("Hanya admin aktif yang bisa menonaktifkan akun.");
    expect(() => assertCanDeactivate([u("a", "admin"), u("c", "kasir")], "a", "zzz")).toThrow("Akun tidak ditemukan.");
    expect(() => assertCanDeactivate([u("a", "admin"), u("b", "admin", false)], "a", "b")).toThrow("Akun ini sudah nonaktif.");
  });
  it("admin aktif terakhir dilindungi dan alasannya bisa dibaca layar", () => {
    const solo = [u("a", "admin"), u("c", "kasir")];
    expect(deactivateBlock(solo, "c", "a")).toBe("actor");
    expect(isLastActiveAdmin(solo, "a")).toBe(true);
    expect(isLastActiveAdmin(users, "a")).toBe(false);
    expect(isLastActiveAdmin(solo, "c")).toBe(false);
    expect(deactivateBlock([u("a", "admin"), u("b", "admin")], "a", "a")).toBe("self");
    expect(deactivateBlock([u("a", "admin"), u("b", "admin", false)], "b", "a")).toBe("actor");
    expect(deactivateBlock(users, "a", "b")).toBeNull();
  });
});

describe("peringkat peran", () => {
  const rank = ["kasir", "manajer", "admin"]; // terendah ke tertinggi
  it("hanya boleh memberi peran setara atau di bawah peran sendiri", () => {
    expect(canAssignRole(rank, "manajer", "kasir")).toBe(true);
    expect(canAssignRole(rank, "manajer", "manajer")).toBe(true);
    expect(canAssignRole(rank, "manajer", "admin")).toBe(false);
    expect(canAssignRole(rank, "admin", "admin")).toBe(true);
  });
  it("peran tidak dikenal ditolak di kedua sisi", () => {
    expect(canAssignRole(rank, "hantu", "kasir")).toBe(false);
    expect(canAssignRole(rank, "admin", "hantu")).toBe(false);
    expect(canAssignRole(rank, "admin", "toString")).toBe(false);
  });
  it("assignableRoles menyaring daftar peran", () => {
    expect(assignableRoles(rank, "manajer")).toEqual(["kasir", "manajer"]);
    expect(assignableRoles(rank, "hantu")).toEqual([]);
  });
  it("assertCanAssignRole melempar pesan aman", () => {
    expect(() => assertCanAssignRole(rank, "admin", "kasir")).not.toThrow();
    expect(() => assertCanAssignRole(rank, "manajer", "admin")).toThrow("Anda tidak bisa memberi peran yang lebih tinggi dari peran Anda.");
    expect(() => assertCanAssignRole(rank, "manajer", "hantu")).toThrow("Peran tidak dikenal.");
  });
});
