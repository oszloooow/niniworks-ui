import { describe, expect, it } from "vitest";
import { describeError } from "@/ui/niniworks/auth/server/safe-error";

describe("describeError (pesan galat seed tanpa data pribadi)", () => {
  it("menyertakan kode dan rantai cause, tanpa email dan tanpa parameter query", () => {
    const pg = Object.assign(new Error('duplicate key value violates unique constraint "user_email_unique"'), {
      code: "23505",
      detail: "Key (email)=(owner@toko.id) already exists.",
    });
    const drizzle = new Error('Failed query: insert into "user" ("id", "email") values ($1, $2)\nparams: abc,owner@toko.id', { cause: pg });
    const text = describeError(drizzle, ["owner@toko.id"]);
    expect(text).toContain("23505");
    expect(text).toContain("user_email_unique");
    expect(text).not.toContain("owner@toko.id");
    expect(text).not.toContain("params: abc");
  });
  it("email lain di pesan juga disamarkan; bukan Error tetap jadi teks", () => {
    expect(describeError(new Error("gagal kirim ke Budi.Santoso@Contoh.co.id"))).not.toMatch(/Santoso|Contoh/);
    expect(describeError("ECONNREFUSED")).toBe("ECONNREFUSED");
  });
});
