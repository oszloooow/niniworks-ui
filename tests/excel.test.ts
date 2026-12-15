import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import {
  buildWorkbook,
  exportFileName,
  ExportTooLargeError,
  MAX_EXPORT_ROWS,
  neutralizeCell,
  periodRange,
  safeSheetName,
} from "../src/ui/niniworks/report/excel";

const columns = [
  { header: "Tanggal", key: "tanggal", kind: "date" as const },
  { header: "Pelanggan", key: "nama", kind: "text" as const },
  { header: "Jumlah", key: "qty", kind: "number" as const },
  { header: "Total", key: "total", kind: "money" as const },
];
const base = {
  title: "Penjualan",
  business: "Toko Maju",
  period: { from: "2026-12-01", to: "2026-12-15" },
  columns,
  generatedAt: new Date("2026-12-15T07:30:00Z"),
};

async function read(buf: ArrayBuffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  return wb.worksheets[0];
}
const texts = (ws: ExcelJS.Worksheet) => {
  const out: string[] = [];
  ws.eachRow((r) => r.eachCell((c) => out.push(String(c.value))));
  return out;
};
const headerRowOf = (ws: ExcelJS.Worksheet) => {
  let n = 0;
  ws.eachRow((r, i) => {
    if (r.getCell(1).value === "Tanggal") n = i;
  });
  return n;
};

describe("buildWorkbook", () => {
  it("memuat nama usaha, judul, dan periode", async () => {
    const ws = await read(await buildWorkbook({ ...base, rows: [] }));
    const t = texts(ws).join("|");
    expect(t).toContain("Toko Maju");
    expect(t).toContain("Penjualan");
    expect(t).toContain("1 Des 2026");
    expect(t).toContain("15 Des 2026");
  });

  it("kolom money berupa angka berformat ribuan, tanggal berupa tanggal", async () => {
    const ws = await read(
      await buildWorkbook({ ...base, rows: [{ tanggal: "2026-12-03", nama: "Budi", qty: 2, total: 1500000 }] }),
    );
    const r = ws.getRow(headerRowOf(ws) + 1);
    expect(r.getCell(4).value).toBe(1500000);
    expect(typeof r.getCell(4).value).toBe("number");
    expect(r.getCell(4).numFmt).toMatch(/#,##0/);
    expect(r.getCell(3).value).toBe(2);
    expect(r.getCell(1).value).toBeInstanceOf(Date);
    expect(r.getCell(1).numFmt).toMatch(/yyyy/);
  });

  it("250 baris masuk semua", async () => {
    const rows = Array.from({ length: 250 }, (_, i) => ({ tanggal: "2026-12-03", nama: `P${i}`, qty: i, total: i * 1000 }));
    const ws = await read(await buildWorkbook({ ...base, rows }));
    expect(ws.rowCount - headerRowOf(ws)).toBe(250);
  });

  it("periode tanpa data tetap berisi judul kolom", async () => {
    const ws = await read(await buildWorkbook({ ...base, rows: [] }));
    const h = ws.getRow(headerRowOf(ws));
    expect([1, 2, 3, 4].map((i) => h.getCell(i).value)).toEqual(["Tanggal", "Pelanggan", "Jumlah", "Total"]);
    expect(ws.rowCount).toBe(headerRowOf(ws));
  });

  it("teks berawalan = + - @ tidak menjadi rumus; angka negatif tetap angka", async () => {
    const evil = ["=HYPERLINK(\"http://x\")", "+1+1", "-2+3", "@SUM(A1)", "\tcmd", "\rcmd"];
    const rows = evil.map((nama) => ({ tanggal: "2026-12-03", nama, qty: -3, total: -250000 }));
    const ws = await read(await buildWorkbook({ ...base, rows }));
    const start = headerRowOf(ws) + 1;
    evil.forEach((v, i) => {
      const c = ws.getRow(start + i).getCell(2);
      expect(typeof c.value).toBe("string");
      expect(c.value).not.toMatch(/^[=+\-@\t\r]/);
      expect(String(c.value)).toContain(v.slice(1));
      expect(c.type).not.toBe(ExcelJS.ValueType.Formula);
      expect(ws.getRow(start + i).getCell(4).value).toBe(-250000);
      expect(ws.getRow(start + i).getCell(3).value).toBe(-3);
    });
  });

  it("judul, nama usaha, dan header kolom ikut dinetralkan", async () => {
    const ws = await read(
      await buildWorkbook({
        ...base,
        title: "=1+1",
        business: "@evil",
        columns: [{ header: "=cmd", key: "a", kind: "text" }],
        rows: [],
      }),
    );
    texts(ws).forEach((t) => expect(t).not.toMatch(/^[=+\-@\t\r]/));
  });

  it("hanya kolom yang dideklarasikan masuk; id internal tidak bocor", async () => {
    const ws = await read(
      await buildWorkbook({
        ...base,
        rows: [{ id: "usr_secret_123", token: "tok_abc", tanggal: "2026-12-03", nama: "Budi", qty: 1, total: 1 }],
      }),
    );
    const t = texts(ws).join("|");
    expect(t).not.toContain("usr_secret_123");
    expect(t).not.toContain("tok_abc");
    expect(t.toLowerCase()).not.toContain("niniworks");
  });

  it("melewati batas baris dengan pesan jelas", async () => {
    const rows = Array.from({ length: MAX_EXPORT_ROWS + 1 }, () => ({ nama: "x" }));
    await expect(buildWorkbook({ ...base, rows })).rejects.toBeInstanceOf(ExportTooLargeError);
    await expect(buildWorkbook({ ...base, rows })).rejects.toThrow(/Persempit/);
  });

  it("nama sheet diamankan", async () => {
    const ws = await read(await buildWorkbook({ ...base, title: "Laporan/[Penjualan]: *sangat? panjang sekali judulnya", rows: [] }));
    expect(ws.name.length).toBeLessThanOrEqual(31);
    expect(ws.name).not.toMatch(/[\[\]:*?/\\]/);
  });
});

describe("helper", () => {
  it("neutralizeCell", () => {
    expect(neutralizeCell("=A1")).toBe("'=A1");
    expect(neutralizeCell("-1")).toBe("'-1");
    expect(neutralizeCell("biasa")).toBe("biasa");
    expect(neutralizeCell("")).toBe("");
  });
  it("safeSheetName", () => {
    expect(safeSheetName("a/b\\c:d*e?f[g]h")).toBe("a b c d e f g h".replace(/ /g, " "));
    expect(safeSheetName("")).toBe("Laporan");
    expect(safeSheetName("'apos'")).not.toMatch(/^'|'$/);
    expect(safeSheetName("x".repeat(60)).length).toBe(31);
  });
  it("exportFileName tanpa pemisah path, label Indonesia + tanggal", () => {
    const n = exportFileName("../../etc/Penjualan Harian", { from: "2026-12-01", to: "2026-12-15" });
    expect(n).toMatch(/^Laporan-[A-Za-z0-9-]+_2026-12-01_sd_2026-12-15\.xlsx$/);
    expect(n).not.toMatch(/[\\/]|\.\./);
    expect(exportFileName("", { from: "2026-12-01", to: "2026-12-15" })).toMatch(/^Laporan_/);
  });
});

describe("periodRange", () => {
  const today = new Date("2026-12-15T05:00:00Z");
  it("menghitung dari hari ini (WIB)", () => {
    expect(periodRange("7h", today)).toEqual({ from: "2026-12-09", to: "2026-12-15" });
    expect(periodRange("30h", today)).toEqual({ from: "2026-11-16", to: "2026-12-15" });
    expect(periodRange("3b", today)).toEqual({ from: "2026-09-16", to: "2026-12-15" });
    expect(periodRange("12b", today)).toEqual({ from: "2025-12-16", to: "2026-12-15" });
  });
});
