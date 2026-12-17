import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Urutan warna seri harus tetap terbedakan oleh pembaca buta warna. Hitungan sama dengan
 * validate_palette.js (skill dataviz): OKLab x100, simulasi Machado 2009 severity 1.0,
 * pasangan bersebelahan. Target CVD >= 8, lantai penglihatan normal >= 15.
 */
const css = readFileSync("src/ui/niniworks/tokens.css", "utf8");
const palette = (scope: RegExp) => {
  const block = css.match(scope)?.[0] ?? "";
  return Array.from({ length: 8 }, (_, i) => block.match(new RegExp(`--nw-series-${i + 1}:\\s*(#[0-9a-fA-F]{6})`))?.[1] ?? "");
};

const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const rgb = (hex: string) => [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
type M = number[][];
const PROTAN: M = [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]];
const DEUTAN: M = [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]];
const mul = (m: M, v: number[]) => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
function oklab([r, g, b]: number[]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const dE = (a: number[], b: number[]) => 100 * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const clamp = (v: number[]) => v.map((x) => Math.min(1, Math.max(0, x)));

function worstAdjacent(hex: string[], sim?: M) {
  const lab = hex.map((h) => oklab(sim ? clamp(mul(sim, rgb(h))) : rgb(h)));
  return Math.min(...lab.slice(1).map((l, i) => dE(lab[i], l)));
}

describe.each([
  ["pro (bawaan)", /:root\s*\{[\s\S]*?\n\}/],
  ["fun", /:root\[data-gaya="fun"\][\s\S]*?\n\}/],
])("palet seri gaya %s", (_name, scope) => {
  const fun = _name === "fun";
  // Gaya fun hanya menimpa bila perlu; selebihnya memakai palet bawaan.
  const hex = (() => {
    const own = palette(scope);
    return own.every(Boolean) ? own : palette(/:root\s*\{[\s\S]*?\n\}/);
  })();
  it("delapan warna heksa", () => {
    expect(hex.every((h) => /^#[0-9a-f]{6}$/i.test(h))).toBe(true);
    expect(fun || hex.length === 8).toBe(true);
  });
  it("tiap warna seri dan \"Lainnya\" >= 3:1 terhadap permukaan dan kanvas", () => {
    const token = (name: string) => css.match(new RegExp(`--nw-${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1] ?? "";
    const lum = (h: string) => rgb(h).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    for (const bg of [token("surface"), token("canvas")]) {
      for (const h of [...hex, token("series-other")]) {
        expect((lum(bg) + 0.05) / (lum(h) + 0.05), `${h} di ${bg}`).toBeGreaterThanOrEqual(3);
      }
    }
  });
  it("pasangan bersebelahan terbedakan di protan dan deutan (>= 8)", () => {
    expect(worstAdjacent(hex, PROTAN)).toBeGreaterThanOrEqual(8);
    expect(worstAdjacent(hex, DEUTAN)).toBeGreaterThanOrEqual(8);
  });
  it("pasangan bersebelahan terbedakan di penglihatan normal (>= 15)", () => {
    expect(worstAdjacent(hex)).toBeGreaterThanOrEqual(15);
  });
});
