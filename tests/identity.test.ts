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
