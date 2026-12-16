import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

type RegFile = { path: string; target: string; type: string };
type Item = {
  name: string;
  description: string;
  dependencies?: string[];
  devDependencies?: string[];
  registryDependencies?: string[];
  files: RegFile[];
};
const root = join(__dirname, "..");
const registry = JSON.parse(readFileSync(join(root, "registry.json"), "utf8")) as { items: Item[] };
const items = new Map(registry.items.map((i) => [i.name, i]));
const all = items.get("niniworks-all")!;
const REMOTE = "https://template.niniworks.com/r/";

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
function closure(name: string, seen = new Set<string>()): Item[] {
  if (seen.has(name)) return [];
  seen.add(name);
  const item = items.get(name)!;
  return [item, ...(item.registryDependencies ?? []).flatMap((d) => closure(d.replace(REMOTE, "").replace(".json", ""), seen))];
}
function pkgOf(spec: string) {
  const parts = spec.split("/");
  return spec.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
}
/** Semua `from "x"`, `import "x"`, `import("x")`, termasuk impor beberapa baris; komentar dibuang dulu. */
function importsOf(path: string): string[] {
  if (!/\.(ts|tsx)$/.test(path)) return [];
  const src = readFileSync(join(root, path), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const out: string[] = [];
  for (const m of src.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)["']([^"']+)["']/g)) out.push(m[1]);
  return out;
}
const PEER = new Set(["react", "react-dom", "next"]);
/** "better-auth@^1.7.30" -> "better-auth"; "@types/pg@^8" -> "@types/pg". */
const nameOf = (dep: string) => (dep.lastIndexOf("@") > 0 ? dep.slice(0, dep.lastIndexOf("@")) : dep);
const versionOf = (dep: string) => (dep.lastIndexOf("@") > 0 ? dep.slice(dep.lastIndexOf("@") + 1) : "");
const pkgJson = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};
const repoVersions: Record<string, string> = { ...pkgJson.dependencies, ...pkgJson.devDependencies };

describe("registry", () => {
  it("setiap berkas sumber ada dan setiap item punya target", () => {
    for (const item of registry.items)
      for (const f of item.files) {
        expect(existsSync(join(root, f.path)), `${item.name}: ${f.path}`).toBe(true);
        expect(f.target, `${item.name}: ${f.path}`).toBeTruthy();
      }
  });

  it("target sama dengan path, kecuali rute aset merek", () => {
    const routes: Record<string, string> = {
      "src/ui/niniworks/brand/icon-route.ts": "src/app/icon.png/route.ts",
      "src/ui/niniworks/brand/apple-icon-route.ts": "src/app/apple-icon.png/route.ts",
      "src/ui/niniworks/brand/og-image-route.ts": "src/app/brand/og-image.png/route.ts",
      "src/ui/niniworks/brand/logo-route.ts": "src/app/brand/niniworks-logo.png/route.ts",
      "src/ui/niniworks/brand/logo-white-route.ts": "src/app/brand/niniworks-logo-white.png/route.ts",
      "src/ui/niniworks/brand/logo-orange-route.ts": "src/app/brand/niniworks-logo-orange.png/route.ts",
    };
    for (const item of registry.items)
      for (const f of item.files) expect(f.target, f.path).toBe(routes[f.path] ?? f.path);
  });

  it("setiap berkas di src/ui/niniworks terdaftar", () => {
    const listed = new Set(registry.items.filter((i) => i.name !== "niniworks-all").flatMap((i) => i.files.map((f) => f.path)));
    const missing = walk(join(root, "src/ui/niniworks"))
      .map((p) => p.slice(root.length + 1))
      .filter((p) => !listed.has(p) && p !== "src/ui/niniworks/index.ts");
    expect(missing).toEqual([]);
  });

  it("niniworks-all memuat tepat gabungan semua item", () => {
    const union = new Set(registry.items.filter((i) => i.name !== "niniworks-all").flatMap((i) => i.files.map((f) => f.target)));
    union.add("src/ui/niniworks/index.ts");
    expect(new Set(all.files.map((f) => f.target))).toEqual(union);
    expect(all.files.length).toBe(union.size);
  });

  it("setiap dependensi npm dipatok ke versi yang sama dengan package.json repo ini", () => {
    for (const item of registry.items)
      for (const dep of [...(item.dependencies ?? []), ...(item.devDependencies ?? [])]) {
        const name = nameOf(dep);
        expect(versionOf(dep), `${item.name}: ${dep} tanpa versi`).not.toBe("");
        expect(repoVersions[name], `${item.name}: ${name} tidak ada di package.json`).toBeDefined();
        expect(versionOf(dep), `${item.name}: ${dep}`).toBe(repoVersions[name]);
      }
  });

  it("niniworks-all memuat tepat gabungan dependensi semua item, dengan versi yang sama", () => {
    const others = registry.items.filter((i) => i.name !== "niniworks-all");
    expect(new Set(all.dependencies)).toEqual(new Set(others.flatMap((i) => i.dependencies ?? [])));
    expect(new Set(all.devDependencies)).toEqual(new Set(others.flatMap((i) => i.devDependencies ?? [])));
  });

  it("registryDependencies menunjuk item yang ada", () => {
    for (const item of registry.items)
      for (const d of item.registryDependencies ?? []) {
        expect(d.startsWith(REMOTE), d).toBe(true);
        expect(items.has(d.replace(REMOTE, "").replace(".json", "")), `${item.name} -> ${d}`).toBe(true);
      }
  });

  it("dependensi npm mencakup semua impor paket (tiap item dipasang sendirian)", () => {
    for (const item of registry.items) {
      const declared = new Set(
        (item.name === "niniworks-all" ? registry.items : closure(item.name)).flatMap((i) =>
          [...(i.dependencies ?? []), ...(i.devDependencies ?? [])].map(nameOf),
        ),
      );
      for (const f of item.files) {
        for (const spec of importsOf(f.path)) {
          if (spec.startsWith(".") || spec.startsWith("@/") || spec.startsWith("node:")) continue;
          const pkg = pkgOf(spec);
          if (PEER.has(pkg)) continue;
          expect(declared.has(pkg), `${item.name}: ${f.path} memakai ${pkg}`).toBe(true);
        }
      }
    }
  });

  it("impor relatif dan @/ tiap berkas tercakup oleh item itu atau registryDependencies-nya", () => {
    for (const item of registry.items) {
      if (item.name === "niniworks-all") continue;
      const owned = new Set((closure(item.name)).flatMap((i) => i.files.map((f) => f.path)));
      for (const f of item.files) {
        if (!/\.(ts|tsx)$/.test(f.path)) continue;
        for (const spec of importsOf(f.path)) {
          let target: string | null = null;
          if (spec.startsWith(".")) target = join(dirname(f.path), spec);
          else if (spec.startsWith("@/ui/niniworks")) target = "src" + spec.slice(1);
          if (!target) continue;
          const norm = target.replace(/\\/g, "/");
          const hit = [".ts", ".tsx", ".css", "/index.ts", ""].map((e) => norm + e).find((c) => owned.has(c));
          expect(hit, `${item.name}: ${f.path} mengimpor ${spec}, tidak dipasang bersama item ini`).toBeTruthy();
        }
      }
    }
  });

  it("item klien tidak mengimpor berkas server-only", () => {
    const SERVER = (p: string) => p.includes("/auth/server/") || p.endsWith("/email/send.ts");
    for (const item of registry.items) {
      if (["auth-server", "email", "niniworks-all"].includes(item.name)) continue;
      expect(closure(item.name).some((i) => ["auth-server"].includes(i.name)), `${item.name} bergantung pada auth-server`).toBe(false);
      for (const f of item.files)
        for (const spec of importsOf(f.path)) {
          const t = spec.startsWith(".") ? join(dirname(f.path), spec) : spec.startsWith("@/") ? "src" + spec.slice(1) : "";
          expect(t && SERVER(t + ".ts"), `${item.name}: ${f.path} mengimpor ${spec}`).toBeFalsy();
        }
    }
  });

  it("closure auth-server dan email persis seperti yang diputuskan", () => {
    // auth-server ikut memasang kit dasar karena memakai tipe dan aturan dari `auth` (yang butuh base + form-kit).
    // Tidak boleh ada item tampilan lain (pages, chart, report, app-shell, data-table, feedback).
    expect(closure("auth-server").map((i) => i.name).sort()).toEqual(["auth", "auth-server", "email", "form-kit", "niniworks-base"]);
    expect(closure("email").map((i) => i.name)).toEqual(["email"]);
  });

  it("tidak ada berkas ganda antar item (selain niniworks-all)", () => {
    const seen = new Map<string, string>();
    for (const item of registry.items) {
      if (item.name === "niniworks-all") continue;
      for (const f of item.files) {
        expect(seen.get(f.target), `${f.target} ada di ${seen.get(f.target)} dan ${item.name}`).toBeUndefined();
        seen.set(f.target, item.name);
      }
    }
  });

  it("niniworks-all mendeklarasikan semua dependensi", () => {
    for (const item of registry.items)
      for (const d of item.dependencies ?? []) expect(all.dependencies, d).toContain(d);
    const names = (all.dependencies ?? []).map(nameOf);
    for (const d of ["recharts", "react-is", "exceljs", "nodemailer", "better-auth", "drizzle-orm", "zod", "pg"])
      expect(names).toContain(d);
    expect((all.devDependencies ?? []).map(nameOf)).toEqual(expect.arrayContaining(["@types/nodemailer", "@types/pg", "drizzle-kit", "tsx"]));
  });

  it("public/r identik dengan sumber", () => {
    for (const item of registry.items) {
      const built = JSON.parse(readFileSync(join(root, "public/r", `${item.name}.json`), "utf8")) as { files: { path: string; content: string; target: string }[] };
      expect(built.files.map((f) => f.path)).toEqual(item.files.map((f) => f.path));
      for (const f of built.files) {
        expect(f.content, `${item.name}: ${f.path}`).toBe(readFileSync(join(root, f.path), "utf8"));
      }
    }
  });

  it("aset merek yang dikirim sama dengan berkas PNG aslinya", async () => {
    const a = await import("../src/ui/niniworks/brand/assets");
    const same = (b64: string, file: string) => expect(Buffer.from(b64, "base64").equals(readFileSync(join(root, file)))).toBe(true);
    same(a.ICON_PNG, "src/app/icon.png");
    same(a.APPLE_ICON_PNG, "src/app/apple-icon.png");
    same(a.OG_IMAGE_PNG, "public/brand/og-image.png");
    same(a.LOGO_PNG, "public/brand/niniworks-logo.png");
    same(a.LOGO_WHITE_PNG, "public/brand/niniworks-logo-white.png");
    same(a.LOGO_ORANGE_PNG, "public/brand/niniworks-logo-orange.png");
  });

  it("setiap gambar /brand/*.png yang dirujuk kode kit ikut dipasang", () => {
    const targets = all.files.map((f) => f.target);
    const refs = new Set<string>();
    for (const f of all.files.filter((x) => /\.(ts|tsx)$/.test(x.path) && !x.path.includes("/brand/")))
      for (const m of readFileSync(join(root, f.path), "utf8").matchAll(/"(\/[\w/-]+\.png)"/g)) refs.add(m[1]);
    expect(refs.size).toBeGreaterThan(0);
    for (const url of refs) {
      const want = `src/app${url}/route.ts`;
      expect(targets, url).toContain(want);
    }
  });

  it("kontrak overlay terdokumentasi di README yang ikut dipasang", () => {
    const readme = readFileSync(join(root, "src/ui/niniworks/README.md"), "utf8");
    expect(all.files.map((f) => f.target)).toContain("src/ui/niniworks/README.md");
    for (const k of [
      "onClose", "onSubmit", "backCloses", "kiosk", "dot", "data-gaya", "<html>",
      "bukan keamanan", "per IP", "Nginx", "Cloudflare", "BETTER_AUTH_SECRET", "OTP", "server-only", "klien",
      "*.template.ts", "/icon.png", "/brand/og-image.png",
    ])
      expect(readme, k).toContain(k);
  });
});
