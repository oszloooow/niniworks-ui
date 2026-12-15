import { describe, expect, it } from "vitest";
import { readGaya } from "../src/ui/niniworks/gaya";

describe("readGaya", () => {
  it("membaca gaya dari isi nini.json", () => {
    expect(readGaya({ gaya: "fun" })).toBe("fun");
    expect(readGaya({ gaya: "pro" })).toBe("pro");
  });

  it("nilai kosong atau tak dikenal jadi pro", () => {
    for (const config of [{}, null, undefined, { gaya: "x" }, "fun"]) {
      expect(readGaya(config)).toBe("pro");
    }
  });
});
