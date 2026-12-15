import { describe, expect, it } from "vitest";
import { can, canDeactivate, type ManagedUser } from "../src/ui/niniworks/pages/permissions";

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
