import { describe, expect, it } from "vitest";
import {
  normalizeEmail,
  normalizePhone,
  parseDecimal,
  parseMoney,
  sanitizeOtp,
} from "../src/ui/niniworks/input-rules";

describe("parseMoney", () => {
  it("membaca tulisan rupiah jadi bilangan bulat", () => {
    expect(parseMoney("Rp 1.500.000")).toBe(1500000);
    expect(parseMoney("1500000")).toBe(1500000);
    expect(parseMoney("1.500.000,00")).toBe(1500000);
    expect(parseMoney("")).toBeNull();
    expect(parseMoney("0")).toBe(0);
  });

  it("membuang tanda minus kecuali diizinkan", () => {
    expect(parseMoney("-5000")).toBe(5000);
    expect(parseMoney("-5000", { allowNegative: true })).toBe(-5000);
    expect(parseMoney("-Rp 5.000", { allowNegative: true })).toBe(-5000);
    // ",-" di belakang angka adalah penulisan rupiah, bukan minus.
    expect(parseMoney("Rp 5.000,-", { allowNegative: true })).toBe(5000);
    expect(parseMoney("-", { allowNegative: true })).toBeNull();
  });
});

describe("parseDecimal", () => {
  it("titik pemisah ribuan, koma desimal", () => {
    expect(parseDecimal("1.234,5")).toBe(1234.5);
    expect(parseDecimal(",5")).toBe(0.5);
    expect(parseDecimal("12,")).toBe(12);
    expect(parseDecimal("0")).toBe(0);
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal(",")).toBeNull();
  });
});

describe("normalisasi", () => {
  it("email: tanpa spasi tepi, huruf kecil", () => {
    expect(normalizeEmail("  Owner@Toko.ID ")).toBe("owner@toko.id");
  });

  it("nomor HP jadi 62...", () => {
    expect(normalizePhone("0812-3456-789")).toBe("628123456789");
    expect(normalizePhone("+62 812 3456 789")).toBe("628123456789");
    expect(normalizePhone("812 3456 789")).toBe("628123456789");
    expect(normalizePhone("+62 0812 3456 789")).toBe("628123456789");
    expect(normalizePhone("123")).toBeNull();
    expect(normalizePhone("")).toBeNull();
    expect(normalizePhone("0812abc3456789")).toBeNull();
    expect(normalizePhone("021 555 1234")).toBeNull();
  });

  it("OTP: hanya 6 angka pertama", () => {
    expect(sanitizeOtp("12 34-56")).toBe("123456");
    expect(sanitizeOtp("1234567")).toBe("123456");
  });
});
