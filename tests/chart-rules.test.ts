import { describe, expect, it } from "vitest";
import {
  allowedKinds,
  chartStorageKey,
  compactNumber,
  foldSeries,
  foldSlices,
  periodToNotify,
  readChartChoice,
  resolveKind,
  seriesColor,
  writeChartChoice,
} from "../src/ui/niniworks/chart/chart-rules";

describe("allowedKinds", () => {
  it("tren waktu: garis dan batang", () => {
    expect(allowedKinds("trend", [1])).toEqual(["line", "bar"]);
    expect(allowedKinds("trend", [])).toEqual(["line", "bar"]);
  });
  it("perbandingan: batang tegak dan mendatar", () => {
    expect(allowedKinds("compare", [3, -1])).toEqual(["bar", "hbar"]);
  });
  it("bagian dari total: donat, pie, batang mendatar; nilai negatif hanya batang mendatar", () => {
    expect(allowedKinds("share", [1, 2])).toEqual(["donut", "pie", "hbar"]);
    expect(allowedKinds("share", [1, -2])).toEqual(["hbar"]);
  });
});

describe("resolveKind", () => {
  it("pilihan yang tidak lagi diizinkan diganti pilihan pertama", () => {
    expect(resolveKind("pie", ["hbar"])).toBe("hbar");
    expect(resolveKind("bar", ["line", "bar"])).toBe("bar");
    expect(resolveKind(null, ["line", "bar"])).toBe("line");
    expect(resolveKind("ngawur", ["line", "bar"])).toBe("line");
  });
});

describe("foldSlices", () => {
  const rows = Array.from({ length: 8 }, (_, i) => ({ label: `K${i + 1}`, value: (i + 1) * 10 }));
  it("8 baris menjadi 5 dengan Lainnya di akhir dan total tetap", () => {
    const out = foldSlices(rows);
    expect(out).toHaveLength(5);
    expect(out[4].label).toBe("Lainnya");
    expect(out.reduce((s, r) => s + r.value, 0)).toBe(rows.reduce((s, r) => s + r.value, 0));
  });
  it("irisan yang tampil mendapat warna 1..N-1 menurut urutan nilai, Lainnya -1", () => {
    const out = foldSlices(rows);
    expect(out[0]).toMatchObject({ label: "K8", colorIndex: 0 });
    expect(out[3]).toMatchObject({ label: "K5", colorIndex: 3 });
    expect(out[4].colorIndex).toBe(-1);
  });
  it("yang muat tanpa lipat: warna tetap mengikuti posisi data", () => {
    const out = foldSlices(rows.slice(0, 3));
    expect(out.map((r) => [r.label, r.colorIndex])).toEqual([["K1", 0], ["K2", 1], ["K3", 2]]);
  });
  it.each([12, 20])("%i baris: semua irisan yang tampil berwarna beda, hanya Lainnya abu-abu", (n) => {
    const many = Array.from({ length: n }, (_, i) => ({ label: `K${i}`, value: i + 1 }));
    for (const max of [5, 8]) {
      const out = foldSlices(many, max);
      const colors = out.map((r) => seriesColor(r.colorIndex));
      expect(new Set(colors).size).toBe(out.length);
      expect(colors.filter((c) => c === "var(--nw-series-other)")).toHaveLength(1);
      expect(out.at(-1)!.label).toBe("Lainnya");
      expect(out.slice(0, -1).map((r) => r.colorIndex)).toEqual(out.slice(0, -1).map((_, i) => i));
    }
  });
  it("tidak melipat bila muat", () => {
    expect(foldSlices(rows.slice(0, 5))).toHaveLength(5);
    expect(foldSlices(rows.slice(0, 5)).some((r) => r.label === "Lainnya")).toBe(false);
  });
  it("batas bisa diubah (batang mendatar 8)", () => {
    const many = Array.from({ length: 11 }, (_, i) => ({ label: `K${i}`, value: i + 1 }));
    const out = foldSlices(many, 8);
    expect(out).toHaveLength(8);
    expect(out[7].label).toBe("Lainnya");
  });
});

describe("foldSeries", () => {
  it("lebih dari 8 seri: sisanya digabung ke Lainnya, total tetap", () => {
    const series = Array.from({ length: 10 }, (_, i) => ({ key: `s${i}`, name: `Seri ${i}` }));
    const rows = [{ label: "A", ...Object.fromEntries(series.map((s, i) => [s.key, i + 1])) }];
    const out = foldSeries(series, rows as never);
    expect(out.series).toHaveLength(8);
    expect(out.series[7].name).toBe("Lainnya");
    const sum = (r: Record<string, unknown>) =>
      out.series.reduce((s, x) => s + Number(r[x.key]), 0);
    expect(sum(out.rows[0])).toBe(55);
  });
});

describe("seriesColor", () => {
  it("urutan tetap, tidak berputar", () => {
    expect(seriesColor(0)).toBe("var(--nw-series-1)");
    expect(seriesColor(7)).toBe("var(--nw-series-8)");
    expect(seriesColor(8)).toBe("var(--nw-series-other)");
    expect(seriesColor(-1)).toBe("var(--nw-series-other)");
  });
});

describe("compactNumber", () => {
  it("angka sumbu singkat dalam bahasa Indonesia", () => {
    expect(compactNumber(0)).toBe("0");
    expect(compactNumber(950)).toBe("950");
    expect(compactNumber(1500)).toBe("1,5 rb");
    expect(compactNumber(2_500_000)).toBe("2,5 jt");
    expect(compactNumber(-3_000_000_000)).toBe("-3 M");
    expect(compactNumber(1_250_000_000_000)).toBe("1,25 T");
  });
});

describe("pilihan tersimpan", () => {
  const q = (s: string) => new URLSearchParams(s);
  it("kunci per pengguna", () => {
    expect(chartStorageKey("u1", "omzet")).toBe("nini:chart:u1:omzet");
  });
  it("alamat menang atas penyimpanan; nilai rusak dibuang", () => {
    expect(readChartChoice("omzet", q("c.omzet=bar&p.omzet=3b"), { kind: "line", period: "7h" })).toEqual({ kind: "bar", period: "3b" });
    expect(readChartChoice("omzet", q("c.omzet=x&p.omzet=zzz"), { kind: "line", period: "7h" })).toEqual({ kind: "line", period: "7h" });
    expect(readChartChoice("omzet", q(""), null)).toEqual({ kind: null, period: null });
  });
  it("menulis ke alamat tanpa mengganggu parameter lain", () => {
    expect(writeChartChoice("a=1", "omzet", { kind: "bar", period: "30h" })).toBe("a=1&c.omzet=bar&p.omzet=30h");
    expect(writeChartChoice("c.omzet=bar&a=1", "omzet", { kind: "line", period: "30h" })).toBe("a=1&c.omzet=line&p.omzet=30h");
  });
});

describe("periodToNotify", () => {
  it("tidak memberi tahu saat tidak ada pilihan atau sama dengan bawaan", () => {
    expect(periodToNotify(null, "30h")).toBeNull();
    expect(periodToNotify("30h", "30h")).toBeNull();
    expect(periodToNotify("3b", "30h")).toBe("3b");
  });
});
