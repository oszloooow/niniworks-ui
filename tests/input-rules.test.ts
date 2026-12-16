import { describe, expect, it } from "vitest";
import {
  normalizeEmail,
  normalizePhone,
  parseDecimal,
  parseMoney,
  sanitizeOtp,
  caretAtSameDigit,
  sanitizeNumberTyping,
  toggleSign,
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

describe("tempelan format lain", () => {
  it("desimal: satu titik tanpa koma adalah desimal, kecuali pola ribuan", () => {
    expect(parseDecimal("1.5")).toBe(1.5);
    expect(parseDecimal("12.25")).toBe(12.25);
    expect(parseDecimal("1.2345")).toBe(1.2345);
    expect(parseDecimal("0.500")).toBe(0.5);
    expect(parseDecimal(".500")).toBe(0.5);
    expect(parseDecimal("1.500")).toBe(1500);
    expect(parseDecimal("1.234,5")).toBe(1234.5);
    expect(parseDecimal("1.000.000")).toBe(1000000);
  });

  it("rupiah: format Inggris tidak merusak nilai", () => {
    expect(parseMoney("1500000.00")).toBe(1500000);
    expect(parseMoney("1,500,000.00")).toBe(1500000);
    expect(parseMoney("1,500,000")).toBe(1500000);
    expect(parseMoney("IDR 1,500,000.00")).toBe(1500000);
    expect(parseMoney("-1,500,000.00", { allowNegative: true })).toBe(-1500000);
    expect(parseMoney("1.500.000,00")).toBe(1500000);
    expect(parseMoney("Rp 5.000,-")).toBe(5000);
    expect(parseMoney("Rp.50")).toBe(50);
    expect(parseMoney("1.500")).toBe(1500);
    expect(parseMoney("1500,00")).toBe(1500);
    // Sen tidak pernah 3 angka, jadi koma di sini pemisah ribuan.
    expect(parseMoney("500,000")).toBe(500000);
  });
});

describe("isian angka: minus, kursor, tanda", () => {
  it("parseDecimal menerima minus hanya bila diizinkan", () => {
    expect(parseDecimal("-1,5")).toBe(1.5);
    expect(parseDecimal("-1,5", { allowNegative: true })).toBe(-1.5);
    expect(parseDecimal("-0", { allowNegative: true })).toBe(0);
    expect(parseDecimal("-", { allowNegative: true })).toBeNull();
  });

  it("karakter yang dibuang di depan kursor menggeser kursor, bukan melompat ke akhir", () => {
    expect(sanitizeNumberTyping("12a34", 3, false)).toEqual({ text: "1234", caret: 2 });
    expect(sanitizeNumberTyping("-12", 1, false)).toEqual({ text: "12", caret: 0 });
    expect(sanitizeNumberTyping("-12", 1, true)).toEqual({ text: "-12", caret: 1 });
    // Minus hanya di depan: minus di tengah dibuang.
    expect(sanitizeNumberTyping("12-3", 3, true)).toEqual({ text: "123", caret: 2 });
  });

  it("kursor tetap di angka yang sama saat format berganti", () => {
    // "1.250.|000" (sesudah angka ke-4) -> "1250|000"
    expect(caretAtSameDigit("1.250.000", 6, "1250000")).toBe(4);
    expect(caretAtSameDigit("1250000", 4, "1.250.000")).toBe(5);
    expect(caretAtSameDigit("1.234,5", 7, "1234,5")).toBe(6);
    expect(caretAtSameDigit("-1.000", 1, "-1000")).toBe(1);
    expect(caretAtSameDigit("", 0, "123")).toBe(0);
  });

  it("toggleSign membalik tanda teks isian", () => {
    expect(toggleSign("1500")).toBe("-1500");
    expect(toggleSign("-1500")).toBe("1500");
    expect(toggleSign("")).toBe("-");
    expect(toggleSign("-")).toBe("");
  });
});
