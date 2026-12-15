import { describe, expect, it } from "vitest";
import { formSurface, readListState, writeListState } from "../src/ui/niniworks/url-state";

describe("formSurface", () => {
  it("memilih bentuk form menurut jumlah field dan baris item", () => {
    expect([formSurface(5, false), formSurface(6, false), formSurface(13, false), formSurface(2, true)]).toEqual([
      "modal",
      "drawer",
      "page",
      "page",
    ]);
    expect([formSurface(0, false), formSurface(12, false)]).toEqual(["modal", "drawer"]);
  });
});

describe("list state di alamat", () => {
  it("bolak-balik tanpa kehilangan nilai", () => {
    const s = { search: "kopi susu", sort: "total", dir: "desc", page: 3, filters: { status: "lunas" } } as const;
    expect(readListState(new URLSearchParams(writeListState(s)))).toEqual(s);
  });

  it("nilai rusak jatuh ke bawaan", () => {
    expect(readListState(new URLSearchParams("page=-2&dir=xyz"))).toMatchObject({ page: 1, dir: "asc" });
    expect(readListState(new URLSearchParams("page=abc"))).toMatchObject({ page: 1 });
    expect(readListState(new URLSearchParams(""))).toEqual({
      search: "",
      sort: null,
      dir: "asc",
      page: 1,
      filters: {},
    });
  });

  it("keadaan bawaan menulis alamat kosong", () => {
    expect(writeListState({ search: "", sort: null, dir: "asc", page: 1, filters: {} })).toBe("");
    expect(writeListState({ search: "", sort: null, dir: "asc", page: 1, filters: { status: "" } })).toBe("");
  });

  it("filter dengan karakter khusus selamat", () => {
    const s = { search: "a&b=c", sort: null, dir: "asc", page: 1, filters: { "kategori lain": "x y" } } as const;
    expect(readListState(new URLSearchParams(writeListState(s)))).toEqual(s);
  });
});

describe("kerasnya pembacaan alamat", () => {
  it("filter berbahaya tidak mencemari dan objeknya tanpa prototipe", () => {
    const f = readListState(new URLSearchParams("f.__proto__=x&f.constructor=y&f.status=a")).filters;
    expect(Object.getPrototypeOf(f)).toBeNull();
    expect(Object.keys(f)).toEqual(["constructor", "status"]);
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  it("kunci urutan yang tidak dikenal dibuang", () => {
    const q = new URLSearchParams("sort=hack&dir=desc");
    expect(readListState(q, { sortKeys: ["total"] })).toMatchObject({ sort: null, dir: "asc" });
    expect(readListState(new URLSearchParams("sort=total"), { sortKeys: ["total"] }).sort).toBe("total");
  });

  it("awalan memisahkan beberapa tabel di satu halaman", () => {
    const s = { search: "a", sort: "total", dir: "desc", page: 2, filters: { status: "x" } } as const;
    const qs = writeListState(s, { prefix: "t1" });
    expect(qs).toContain("t1.q=a");
    expect(readListState(new URLSearchParams(qs), { prefix: "t1" })).toEqual(s);
    expect(readListState(new URLSearchParams(qs), { prefix: "t2" }).search).toBe("");
  });
});
