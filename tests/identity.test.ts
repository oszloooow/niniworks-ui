import { describe, expect, it } from "vitest";
import { copy } from "../src/ui/niniworks/copy";
import { ninimetadata } from "../src/ui/niniworks/identity";
import { shouldShowBrandFooter } from "../src/ui/niniworks/brand-footer";

describe("copy", () => {
  it("memakai kata baku", () => {
    expect(copy.save).toBe("Simpan");
    expect(copy.cancel).toBe("Batal");
    expect(copy.delete).toBe("Hapus");
    expect(copy.void).toBe("Batalkan");
    expect(copy.retry).toBe("Coba lagi");
  });
  it("deleteConfirm menyebut nama datanya", () => {
    const t = copy.deleteConfirm("Kopi Susu");
    expect(t).toContain("Kopi Susu");
    expect(t).toMatch(/tidak bisa dikembalikan/);
  });
  it("empty menyebut langkah berikutnya", () => {
    expect(copy.empty("produk")).toMatch(/Belum ada produk/);
    expect(copy.empty("produk")).toMatch(/Tambah/);
  });
});

describe("shouldShowBrandFooter", () => {
  it("tampil di domain niniworks, hilang di domain klien", () => {
    expect(shouldShowBrandFooter("toko.niniworks.com")).toBe(true);
    expect(shouldShowBrandFooter("klien.co.id")).toBe(false);
    expect(shouldShowBrandFooter("niniworks.com.jahat.id")).toBe(false);
    expect(shouldShowBrandFooter("jahatniniworks.com")).toBe(false);
  });
});

describe("ninimetadata", () => {
  const m = ninimetadata({ appName: "Nini Kasir", baseUrl: "https://kasir.niniworks.com" });
  it("judul, favicon, openGraph 1200x630", () => {
    expect(m.title).toBe("Nini Kasir");
    expect(String(m.metadataBase)).toBe("https://kasir.niniworks.com/");
    expect(m.icons).toBeTruthy();
    const og = m.openGraph as { images: { width: number; height: number }[] };
    expect(og.images[0].width).toBe(1200);
    expect(og.images[0].height).toBe(630);
  });
});

describe("ninimetadata: deskripsi", () => {
  it("domain klien tanpa kredit Niniworks dan tanpa tanda pisah panjang", () => {
    const m = ninimetadata({ appName: "Kasir Toko", baseUrl: "https://kasir.klien.co.id" });
    const og = m.openGraph as { description: string };
    for (const d of [String(m.description), og.description, String((m.twitter as { description: string }).description)]) {
      expect(d).not.toMatch(/niniworks/i);
      expect(d).not.toMatch(/\u2014/);
    }
  });
  it("domain niniworks boleh menyebut Niniworks, tetap tanpa tanda pisah panjang", () => {
    const m = ninimetadata({ appName: "Nini Kasir", baseUrl: "https://kasir.niniworks.com" });
    expect(String(m.description)).toMatch(/Niniworks/);
    expect(String(m.description)).not.toMatch(/\u2014/);
  });
  it("domain mirip niniworks diperlakukan sebagai domain klien", () => {
    const m = ninimetadata({ appName: "X", baseUrl: "https://niniworks.com.jahat.id" });
    expect(String(m.description)).not.toMatch(/niniworks/i);
  });
  it("deskripsi bisa diisi sendiri", () => {
    const m = ninimetadata({ appName: "X", baseUrl: "https://x.co.id", description: "Kasir harian." });
    expect(m.description).toBe("Kasir harian.");
  });
});
