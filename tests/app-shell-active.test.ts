import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/data/arsip/2025" }));

import { AppShell, type NavItem } from "../src/ui/niniworks/app-shell";
import { Button } from "../src/ui/niniworks/button";

describe("menu aktif pada href bersarang", () => {
  it("hanya item dengan href cocok terpanjang yang aktif", () => {
    const navItems: NavItem[] = [
      { key: "data", label: "Data", href: "/data/", icon: null },
      { key: "arsip", label: "Arsip", href: "/data/arsip", icon: null },
    ];
    const html = renderToStaticMarkup(createElement(AppShell, { appName: "Toko", navItems, children: "isi" }));
    const current = [...html.matchAll(/<a [^>]*aria-current="page"[^>]*>/g)].map((m) => /href="([^"]+)"/.exec(m[0])?.[1]);
    expect(current.length).toBeGreaterThan(0);
    expect(new Set(current)).toEqual(new Set(["/data/arsip"]));
  });
});

describe("Button loading", () => {
  it("tetap bisa difokus (aria-disabled, bukan disabled) supaya fokus tidak jatuh ke body", () => {
    const html = renderToStaticMarkup(createElement(Button, { loading: true }, "Simpan"));
    expect(html).not.toMatch(/\sdisabled=""/);
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain('aria-busy="true"');
  });
  it("disabled biasa tetap disabled", () => {
    expect(renderToStaticMarkup(createElement(Button, { disabled: true }, "Simpan"))).toMatch(/\sdisabled=""/);
  });
});
