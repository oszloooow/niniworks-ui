import { describe, expect, it } from "vitest";
import {
  filterRows,
  nextSort,
  pageList,
  paginate,
  sortRows,
} from "../src/ui/niniworks/table-logic";
import {
  formatAngka,
  formatRupiah,
  formatTanggal,
  parseAngka,
} from "../src/ui/niniworks/format";
import { shouldShowBrandFooter } from "../src/ui/niniworks/brand-footer";

describe("table-logic", () => {
  const rows = [
    { id: "1", code: "INV-2", role: "Kasir", total: 500000 },
    { id: "2", code: "INV-10", role: "Gudang", total: 1200000 },
    { id: "3", code: "INV-1", role: "Admin Toko", total: null as number | null },
  ];

  it("filters across multiple fields with multi-word tokens", () => {
    const res = filterRows(rows, "inv-10 gudang", [
      (r) => r.code,
      (r) => r.role,
    ]);
    expect(res.map((r) => r.id)).toEqual(["2"]);
  });

  it("sorts naturally with empty values always at the end", () => {
    const asc = sortRows(rows, (r) => r.total, "asc");
    expect(asc.map((r) => r.id)).toEqual(["1", "2", "3"]);

    const desc = sortRows(rows, (r) => r.total, "desc");
    expect(desc.map((r) => r.id)).toEqual(["2", "1", "3"]);

    const nat = sortRows(rows, (r) => r.code, "asc");
    expect(nat.map((r) => r.code)).toEqual(["INV-1", "INV-2", "INV-10"]);
  });

  it("paginates and clamps out-of-range pages", () => {
    const p = paginate(rows, 99, 2);
    expect(p.page).toBe(2);
    expect(p.pageCount).toBe(2);
    expect(p.from).toBe(3);
    expect(p.to).toBe(3);
    expect(p.rows.length).toBe(1);
  });

  it("cycles sort direction asc -> desc -> null", () => {
    let s = nextSort({ key: null, dir: "asc" }, "total");
    expect(s).toEqual({ key: "total", dir: "asc" });
    s = nextSort(s, "total");
    expect(s).toEqual({ key: "total", dir: "desc" });
    s = nextSort(s, "total");
    expect(s).toEqual({ key: null, dir: "asc" });
  });

  it("builds compact pageList with ellipsis", () => {
    expect(pageList(1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageList(10, 20)).toContain("…");
    expect(pageList(10, 20)[0]).toBe(1);
    expect(pageList(10, 20).at(-1)).toBe(20);
  });
});

describe("format helpers", () => {
  it("formats and parses Indonesian currency and numbers", () => {
    expect(formatRupiah(1500000)).toBe("Rp 1.500.000");
    expect(formatRupiah(null)).toBe("-");
    // Sama di semua mesin (Safari menulis "Rp1.500.000" bila memakai Intl currency).
    expect(formatRupiah(-1200)).toBe("-Rp 1.200");
    expect(formatRupiah(0)).toBe("Rp 0");
    expect(formatRupiah(-0.2)).toBe("Rp 0");
    expect(formatRupiah(1_250_000_000_000)).toBe("Rp 1.250.000.000.000");
    expect(formatAngka(1500000)).toBe("1.500.000");
    expect(parseAngka("Rp 1.500.000")).toBe(1500000);
    expect(parseAngka("")).toBeNull();
  });

  it("formats Indonesian date in WIB", () => {
    expect(formatTanggal("2026-12-15T09:00:00+07:00")).toContain("2026");
    expect(formatTanggal("")).toBe("-");
  });
});

describe("BrandFooter visibility", () => {
  it("shows on *.niniworks.com and localhost in auto mode, hides on client domains", () => {
    expect(shouldShowBrandFooter("rinjani.niniworks.com", "auto")).toBe(true);
    expect(shouldShowBrandFooter("niniworks.com", "auto")).toBe(true);
    expect(shouldShowBrandFooter("localhost", "auto")).toBe(true);
    expect(shouldShowBrandFooter("app.ptrinjani.co.id", "auto")).toBe(false);
  });

  it("huruf besar dan titik akhir (FQDN) dikenali; domain tiruan tidak", () => {
    expect(shouldShowBrandFooter("RINJANI.NINIWORKS.COM", "auto")).toBe(true);
    expect(shouldShowBrandFooter("rinjani.niniworks.com.", "auto")).toBe(true);
    expect(shouldShowBrandFooter("niniworks.com.", "auto")).toBe(true);
    expect(shouldShowBrandFooter("evilniniworks.com", "auto")).toBe(false);
    expect(shouldShowBrandFooter("niniworks.com.evil.id", "auto")).toBe(false);
    expect(shouldShowBrandFooter("app.ptrinjani.co.id.", "auto")).toBe(false);
  });

  it("respects explicit never / always overrides", () => {
    expect(shouldShowBrandFooter("rinjani.niniworks.com", "never")).toBe(false);
    expect(shouldShowBrandFooter("app.ptrinjani.co.id", "always")).toBe(true);
  });
});
