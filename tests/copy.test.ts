import { describe, expect, it } from "vitest";
import { copy, UserError, userMessage } from "@/ui/niniworks/copy";

describe("userMessage: pesan galat yang boleh tampil di layar", () => {
  const fb = copy.saveFailed;
  it("pesan yang ditulis untuk pengguna tampil apa adanya", () => {
    expect(userMessage(new UserError("Nama toko sudah dipakai."), fb)).toBe("Nama toko sudah dipakai.");
    expect(userMessage(new Error("Koneksi ke server terputus. Coba lagi."), fb)).toBe("Koneksi ke server terputus. Coba lagi.");
  });
  it("galat teknis diganti teks baku", () => {
    for (const e of [
      new TypeError("Cannot read properties of undefined (reading 'id')"),
      new TypeError("Failed to fetch"),
      new Error("NetworkError when attempting to fetch resource."),
      new Error("An error occurred in the Server Components render. The specific message is omitted in production builds"),
      new Error('Failed query: insert into "user" values ($1)'),
      new Error("connect ECONNREFUSED 127.0.0.1:5432"),
      new Error("x".repeat(300)),
      new Error("baris satu\nbaris dua"),
      Object.assign(new Error("duplicate key"), { name: "DrizzleQueryError" }),
      new Error(""),
      "string mentah",
      null,
    ]) {
      expect(userMessage(e, fb)).toBe(fb);
    }
  });
  it("satu frasa untuk gagal menyimpan dan gagal diproses, keduanya menyebut cara memperbaiki", () => {
    expect(copy.saveFailed).toMatch(/^Gagal menyimpan\. .+ coba lagi\.$/);
    expect(copy.actionFailed).toMatch(/^Gagal diproses\. .+ coba lagi\.$/);
  });
});
