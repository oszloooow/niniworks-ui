import { formatRupiah, formatTanggalWaktu } from "@/ui/niniworks/format";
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

describe("perbaikan tinjauan", () => {
  it("sel lebih dari 32.767 karakter dipotong", async () => {
    const ws = await read(await buildWorkbook({ ...base, rows: [{ nama: "x".repeat(40_000) }] }));
    const v = String(ws.getRow(headerRowOf(ws) + 1).getCell(2).value);
    expect(v.length).toBe(32_001);
    expect(v.endsWith("…")).toBe(true);
  });

  it("filter aktif dan periode ditulis di baris kepala", async () => {
    const ws = await read(await buildWorkbook({ ...base, activeFilters: ["Kategori: Minuman", "Kasir: Dewi"], rows: [] }));
    const t = texts(ws);
    expect(t).toContain("Filter: Kategori: Minuman; Kasir: Dewi");
    expect(t.some((x) => x.startsWith("Periode: "))).toBe(true);
  });

  it("tanpa filter aktif, tidak ada baris Filter", async () => {
    const ws = await read(await buildWorkbook({ ...base, rows: [] }));
    expect(texts(ws).some((x) => x.startsWith("Filter:"))).toBe(false);
  });

  it("tanggal berjam diubah ke hari kalender WIB; tanggal saja tetap", async () => {
    const rows = [
      { tanggal: "2026-12-03T00:30:00+07:00" },
      { tanggal: "2026-12-03T23:30:00Z" },
      { tanggal: "2026-12-03" },
      { tanggal: new Date("2026-12-03T17:30:00Z") },
    ];
    const ws = await read(await buildWorkbook({ ...base, rows }));
    const s = headerRowOf(ws) + 1;
    const day = (i: number) => (ws.getRow(s + i).getCell(1).value as Date).toISOString().slice(0, 10);
    expect([0, 1, 2, 3].map(day)).toEqual(["2026-12-03", "2026-12-04", "2026-12-03", "2026-12-04"]);
  });

  it("tanggal berjam tanpa zona dibaca sebagai WIB, apa pun zona mesin", async () => {
    const tz = process.env.TZ;
    process.env.TZ = "America/Los_Angeles";
    try {
      // 23:30 WIB tanggal 3; dibaca sebagai jam lokal Los Angeles akan menjadi tanggal 4 WIB.
      const ws = await read(await buildWorkbook({ ...base, rows: [{ tanggal: "2026-12-03T23:30:00" }, { tanggal: "2026-12-03 06:00" }] }));
      const s = headerRowOf(ws) + 1;
      const day = (i: number) => (ws.getRow(s + i).getCell(1).value as Date).toISOString().slice(0, 10);
      expect([0, 1].map(day)).toEqual(["2026-12-03", "2026-12-03"]);
      expect(formatTanggalWaktu("2026-12-03T23:30:00")).toBe(formatTanggalWaktu("2026-12-03T23:30:00+07:00"));
    } finally {
      if (tz === undefined) delete process.env.TZ;
      else process.env.TZ = tz;
    }
  });

  it("formatRupiah membulatkan setengah menjauhi nol, simetris untuk negatif", () => {
    expect(formatRupiah(1.5)).toBe("Rp 2");
    expect(formatRupiah(-1.5)).toBe("-Rp 2");
    expect(formatRupiah(-0.4)).toBe("Rp 0");
  });

  it("angka asli di kolom teks tetap angka; teks angka polos tidak diberi petik", async () => {
    const ws = await read(await buildWorkbook({ ...base, rows: [{ nama: -5 }, { nama: "-5" }, { nama: "+62812" }] }));
    const s = headerRowOf(ws) + 1;
    expect(ws.getRow(s).getCell(2).value).toBe(-5);
    expect(ws.getRow(s + 1).getCell(2).value).toBe("-5");
    expect(ws.getRow(s + 2).getCell(2).value).toBe("'+62812");
  });

  it("nama sheet History diganti (nama terpakai Excel)", () => {
    expect(safeSheetName("History").toLowerCase()).not.toBe("history");
    expect(safeSheetName("history").toLowerCase()).not.toBe("history");
  });

  it("NaN dan Infinity dikosongkan dan dihitung", async () => {
    let bad = 0;
    const ws = await read(
      await buildWorkbook({
        ...base,
        onInvalid: (n) => (bad = n),
        rows: [{ qty: NaN, total: Infinity }, { qty: 1, total: 2 }],
      }),
    );
    const r = ws.getRow(headerRowOf(ws) + 1);
    expect(r.getCell(3).value).toBeNull();
    expect(r.getCell(4).value).toBeNull();
    expect(bad).toBe(2);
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
