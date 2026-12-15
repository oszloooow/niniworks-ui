import { describe, expect, it } from "vitest";
import { passwordError, safeNext } from "@/ui/niniworks/auth/rules";

describe("passwordError", () => {
  it("minimal 8 karakter tanpa kewajiban simbol", () => {
    expect(passwordError("1234567")).toBe("Password minimal 8 karakter.");
    expect(passwordError("12345678")).toBeNull();
  });
  it("memeriksa konfirmasi bila diberikan", () => {
    expect(passwordError("12345678", "12345679")).toBe("Konfirmasi password tidak sama.");
    expect(passwordError("12345678", "")).toBe("Konfirmasi password tidak sama.");
    expect(passwordError("12345678", "12345678")).toBeNull();
  });
});

describe("safeNext", () => {
  it("menerima alamat di aplikasi sendiri", () => {
    expect(safeNext("/pesanan")).toBe("/pesanan");
    expect(safeNext("/pesanan?status=lunas#atas")).toBe("/pesanan?status=lunas#atas");
  });
  it("menolak alamat luar, termasuk yang disamarkan", () => {
    for (const bad of ["//jahat.id", "https://jahat.id", "/\\jahat.id", "/\t/jahat.id", "/\n/jahat.id", "pesanan", "javascript:alert(1)", "", null])
      expect(safeNext(bad), String(bad)).toBe("/");
  });
});

describe("safeNext: titik dan backslash yang dinormalkan browser", () => {
  it("menolak yang berakhir di host lain", () => {
    for (const bad of ["/..//jahat.id", "/.//jahat.id/x", "/%2e%2e//jahat.id", "/a/..//jahat.id", "/..\\/jahat.id"])
      expect(safeNext(bad), bad).toBe("/");
  });
  it("mengembalikan path yang sudah dinormalkan", () => {
    expect(safeNext("/a/../pesanan?x=1#y")).toBe("/pesanan?x=1#y");
  });
});
