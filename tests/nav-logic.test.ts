import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AppShell, type NavItem } from "../src/ui/niniworks/app-shell";
import { groupNav, matchNav, visibleNav } from "../src/ui/niniworks/nav-logic";
import { ErrorState } from "../src/ui/niniworks/states";

const items = [
  { key: "a", group: "Ops" },
  { key: "b", permission: "x" },
  { key: "c", group: "Ops" },
] as NavItem[];

describe("nav-logic", () => {
  it("menyembunyikan item yang izinnya ditolak, item tanpa permission tetap tampil", () => {
    expect(visibleNav(items, () => false).map((i) => i.key)).toEqual(["a", "c"]);
    expect(visibleNav(items, (p) => p === "x").map((i) => i.key)).toEqual(["a", "b", "c"]);
  });

  it("mengelompokkan sesuai urutan kemunculan; tanpa grup berlabel null", () => {
    expect(groupNav(items).map((g) => [g.label, g.items.length])).toEqual([["Ops", 2], [null, 1]]);
  });
});

describe("matchNav", () => {
  const nav = [
    { key: "home", href: "/" },
    { key: "data", href: "/data/" },
    { key: "arsip", href: "/data/arsip" },
  ] as NavItem[];

  it("memilih href cocok yang terpanjang, apa pun urutannya", () => {
    expect(matchNav(nav, "/data/arsip/2025/")?.key).toBe("arsip");
    expect(matchNav(nav, "/data/lain")?.key).toBe("data");
    expect(matchNav(nav, "/")?.key).toBe("home");
    expect(matchNav(nav, "/database")).toBeUndefined();
  });
});

describe("AppShell", () => {
  const navItems: NavItem[] = [
    { key: "a", label: "Penjualan", href: "/", icon: null, group: "Operasional", badge: 120 },
    { key: "b", label: "Rahasia Owner", href: "/owner", icon: null, permission: "owner" },
  ];
  const render = (props: object) =>
    renderToStaticMarkup(createElement(AppShell, { appName: "Toko", navItems, ...props } as Parameters<typeof AppShell>[0]));

  it("menampilkan grup, badge, judul halaman, dan menyembunyikan menu tanpa izin", () => {
    const html = render({ pageTitle: "Rekap Harian" });
    expect(html).toContain("Operasional");
    expect(html).toContain("99+");
    expect(html).toContain("Rekap Harian");
    expect(html).not.toContain("Rahasia Owner");
    expect(render({ can: () => true })).toContain("Rahasia Owner");
  });
});

describe("ErrorState", () => {
  it("menampilkan pesan dan tombol Coba lagi", () => {
    const html = renderToStaticMarkup(createElement(ErrorState, { message: "Koneksi putus.", onRetry: () => {} }));
    expect(html).toContain('role="alert"');
    expect(html).toContain("Koneksi putus.");
    expect(html).toContain("Coba lagi");
  });
});
