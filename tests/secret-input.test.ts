import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OtpInput, PasswordInput } from "../src/ui/niniworks/secret-input";

describe("PasswordInput", () => {
  it("tersembunyi secara default, tombol mata bukan submit dan seluas 44px", () => {
    const html = renderToStaticMarkup(createElement(PasswordInput, { label: "Password" }));
    // nini-ignore: asersi atas HTML hasil render PasswordInput, bukan input buatan sendiri
    expect(html).toContain('type="password"');
    // nini-ignore: asersi atas HTML hasil render PasswordInput, bukan tombol buatan sendiri
    expect(html).toMatch(/<button type="button"[^>]*aria-label="Tampilkan password"/);
    expect(html).toMatch(/<button[^>]*class="[^"]*\bh-11 w-11\b/);
  });
});

describe("OtpInput", () => {
  const render = (props: object) =>
    renderToStaticMarkup(createElement(OtpInput, { value: "123", onChange: () => {}, ...props }));

  it("satu isian angka dengan autofill kode, tanpa maxLength", () => {
    const html = render({});
    // nini-ignore: menghitung elemen input pada HTML hasil render, bukan input buatan sendiri
    expect(html.match(/<input/g)).toHaveLength(1);
    expect(html).toContain('inputMode="numeric"');
    expect(html).toContain('autoComplete="one-time-code"');
    expect(html.toLowerCase()).not.toContain("maxlength");
    expect(html).toContain("Kode OTP");
  });

  it("menampilkan error dan bisa dimatikan", () => {
    const html = render({ error: "Kode salah.", disabled: true });
    expect(html).toContain("Kode salah.");
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('disabled=""');
  });
});
