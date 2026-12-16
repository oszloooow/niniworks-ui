// Uji pasang: aplikasi Next baru di folder sementara (di luar repo), registry dari public/r
// yang disajikan lokal, lalu cek berkas, dependensi, tsc, build, dan halaman demo di peramban.
// Lambat (beberapa menit, butuh npm registry untuk paket): sengaja tidak masuk `npm test`.
// Jalankan: npm run test:install   (KEEP=1 menyimpan folder sementara untuk diperiksa)
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import {
  cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REMOTE = "https://template.niniworks.com/r/";
const failures = [];
let cleanup = () => {};
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { cleanup(); process.exit(130); });
const check = (ok, msg) => {
  console.log(`${ok ? "OK  " : "FAIL"} ${msg}`);
  if (!ok) failures.push(msg);
};
const log = (m) => console.log(`\n== ${m}`);

// Asinkron: server registry lokal hidup di proses ini, jadi event loop tidak boleh diblokir.
function run(cmd, args, cwd) {
  console.log(`$ ${cmd} ${args.join(" ")}`);
  return new Promise((ok) => {
    const p = spawn(cmd, args, { cwd, stdio: ["ignore", "inherit", "inherit"], env: { ...process.env, CI: "1", NEXT_TELEMETRY_DISABLED: "1" } });
    p.on("exit", (code) => ok(code === 0));
    p.on("error", () => ok(false));
  });
}
function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const registry = JSON.parse(readFileSync(join(repo, "registry.json"), "utf8"));
const all = registry.items.find((i) => i.name === "niniworks-all");
const nextVersion = JSON.parse(readFileSync(join(repo, "package.json"), "utf8")).dependencies.next;

const work = mkdtempSync(join(process.env.NINI_TMP ?? tmpdir(), "nini-install-"));
console.log(`Folder sementara: ${work}`);
const served = join(work, "registry");
const appDir = join(work, "app");
let server;
let next;
cleanup = () => {
  next?.kill();
  server?.close();
  if (!process.env.KEEP) rmSync(work, { recursive: true, force: true });
};

try {
  // 1. Salinan public/r dengan URL registryDependencies menunjuk ke server lokal (hanya salinan).
  log("Sajikan registry lokal");
  mkdirSync(join(served, "r"), { recursive: true });
  server = createServer((req, res) => {
    const file = join(served, decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (!file.startsWith(served + sep) || !existsSync(file) || statSync(file).isDirectory()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { "content-type": "application/json" }).end(readFileSync(file));
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const base = `http://127.0.0.1:${server.address().port}/r/`;
  for (const f of readdirSync(join(repo, "public/r"))) {
    writeFileSync(join(served, "r", f), readFileSync(join(repo, "public/r", f), "utf8").replaceAll(REMOTE, base));
  }
  // Setiap item bisa diambil dan semua registryDependencies-nya mengarah ke server lokal.
  for (const item of registry.items) {
    const res = await fetch(`${base}${item.name}.json`);
    const json = await res.json();
    check(res.ok && json.name === item.name, `item ${item.name} tersaji lokal`);
    for (const d of json.registryDependencies ?? []) {
      check((await fetch(d)).ok, `  ${item.name} -> ${d}`);
    }
  }

  // 2. Aplikasi Next baru.
  log("create-next-app");
  if (!(await run("npx", ["--yes", `create-next-app@${nextVersion}`, "app", "--ts", "--tailwind", "--eslint", "--app", "--src-dir",
    "--import-alias", "@/*", "--use-npm", "--no-turbopack", "--yes", "--disable-git"], work))) throw new Error("create-next-app gagal");
  writeFileSync(join(appDir, "components.json"), JSON.stringify({
    $schema: "https://ui.shadcn.com/schema.json", style: "new-york", rsc: true, tsx: true,
    tailwind: { config: "", css: "src/app/globals.css", baseColor: "neutral", cssVariables: true },
    aliases: { components: "@/components", utils: "@/lib/utils", ui: "@/components/ui", lib: "@/lib", hooks: "@/hooks" },
  }, null, 2));

  // 3. Pasang dari registry lokal (shadcn dari repo ini, versi sama dengan yang membangun registry).
  log("shadcn add niniworks-all");
  const shadcn = join(repo, "node_modules/.bin/shadcn");
  if (!(await run(shadcn, ["add", `${base}niniworks-all.json`, "--yes", "--overwrite"], appDir))) throw new Error("shadcn add gagal");

  // 4. Berkas: semua target ada dan isinya sama dengan sumber (PNG lewat rute base64).
  log("Cek berkas");
  for (const f of all.files) {
    const dest = join(appDir, f.target);
    const ok = existsSync(dest) && (f.target === f.path ? readFileSync(dest, "utf8") === readFileSync(join(repo, f.path), "utf8").replaceAll(REMOTE, base) : true);
    check(ok, `berkas ${f.target}`);
  }
  for (const t of ["src/app/icon.png/route.ts", "src/app/apple-icon.png/route.ts", "src/app/brand/og-image.png/route.ts", "src/ui/niniworks/README.md"]) {
    check(existsSync(join(appDir, t)), `aset/kontrak terpasang: ${t}`);
  }

  // 5. Dependensi: semua yang dideklarasikan niniworks-all ada di package.json aplikasi.
  log("Cek dependensi");
  const pkg = JSON.parse(readFileSync(join(appDir, "package.json"), "utf8"));
  const have = { ...pkg.dependencies, ...pkg.devDependencies };
  // Registry memakai "nama@versi" (dipatok sama dengan package.json repo ini).
  const nameOf = (d) => (d.lastIndexOf("@") > 0 ? d.slice(0, d.lastIndexOf("@")) : d);
  for (const spec of [...all.dependencies, ...(all.devDependencies ?? [])]) {
    const d = nameOf(spec);
    check(d in have, `dependensi ${spec}${have[d] ? ` (package.json: ${have[d]})` : ""}`);
    const installed = existsSync(join(appDir, "node_modules", d, "package.json"))
      ? JSON.parse(readFileSync(join(appDir, "node_modules", d, "package.json"), "utf8")).version : null;
    check(!!installed, `terpasang di node_modules: ${d}${installed ? ` ${installed}` : ""}`);
  }

  // 6. Langkah README: globals.css, layout, exclude contoh, kode konsumen (demo dari repo ini).
  log("Terapkan langkah README + halaman demo");
  const css = join(appDir, "src/app/globals.css");
  writeFileSync(css, `@import "tailwindcss";\n@import "../ui/niniworks/tokens.css";\n@import "../ui/niniworks/report/print.css";\n`);
  writeFileSync(join(appDir, "src/app/layout.tsx"), `import { jakarta } from "@/ui/niniworks/fonts";
import { readGaya } from "@/ui/niniworks/gaya";
import { ninimetadata } from "@/ui/niniworks/identity";
import { ToastProvider } from "@/ui/niniworks/toast";
import "./globals.css";

export const metadata = ninimetadata({ appName: "Uji Pasang", baseUrl: "http://localhost:3000" });

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" data-gaya={readGaya(null)} className={\`\${jakarta.variable} h-full antialiased\`}>
      <body className="min-h-full font-sans">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
`);
  writeFileSync(join(appDir, "src/app/page.tsx"), `export default function Home() { return <main>Uji pasang</main>; }\n`);
  const tsconfigPath = join(appDir, "tsconfig.json");
  const tsconfig = JSON.parse(readFileSync(tsconfigPath, "utf8"));
  tsconfig.exclude = [...(tsconfig.exclude ?? []), "**/*.template.ts"];
  writeFileSync(tsconfigPath, JSON.stringify(tsconfig, null, 2));
  cpSync(join(repo, "src/components"), join(appDir, "src/components"), { recursive: true });
  for (const dir of readdirSync(join(repo, "src/app"), { withFileTypes: true })) {
    if (dir.isDirectory() && dir.name !== "api") cpSync(join(repo, "src/app", dir.name), join(appDir, "src/app", dir.name), { recursive: true });
  }
  for (const f of ["error.tsx", "global-error.tsx", "not-found.tsx"]) cpSync(join(repo, "src/app", f), join(appDir, "src/app", f));

  // 7. tsc + build.
  log("tsc --noEmit");
  check(await run("npx", ["tsc", "--noEmit"], appDir), "tsc --noEmit lulus");
  log("next build");
  const built = await run("npm", ["run", "build"], appDir);
  check(built, "next build lulus");

  // 8. Jalankan dan buka halaman di peramban.
  if (built) {
    log("Halaman demo + aset merek");
    const port = 4800 + Math.floor(Math.random() * 500);
    next = spawn(join(appDir, "node_modules/.bin/next"), ["start", "-p", String(port)], { cwd: appDir, stdio: "ignore" });
    const url = `http://127.0.0.1:${port}`;
    for (let i = 0; i < 60; i++) {
      try { if ((await fetch(url)).ok) break; } catch {}
      await new Promise((r) => setTimeout(r, 500));
    }
    for (const [route, file] of [["/icon.png", "src/app/icon.png"], ["/apple-icon.png", "src/app/apple-icon.png"], ["/brand/og-image.png", "public/brand/og-image.png"],
      ["/brand/niniworks-logo.png", "public/brand/niniworks-logo.png"], ["/brand/niniworks-logo-white.png", "public/brand/niniworks-logo-white.png"],
      ["/brand/niniworks-logo-orange.png", "public/brand/niniworks-logo-orange.png"]]) {
      const res = await fetch(url + route);
      const body = Buffer.from(await res.arrayBuffer());
      check(res.ok && res.headers.get("content-type") === "image/png" && body.equals(readFileSync(join(repo, file))), `${route} menyajikan PNG yang sama dengan ${file}`);
    }
    const html = await (await fetch(url + "/login")).text();
    check(/<html[^>]*data-gaya=/.test(html), "data-gaya terpasang pada <html>");
    check(html.includes("/icon.png") && html.includes("/brand/og-image.png"), "metadata memuat /icon.png dan /brand/og-image.png");

    const browser = await chromium.launch();
    try {
      for (const route of ["/login", "/dashboard", "/laporan", "/pengguna", "/data", "/form"]) {
        const page = await browser.newPage();
        const errors = [];
        page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
        page.on("pageerror", (e) => errors.push(e.message));
        const res = await page.goto(url + route);
        await page.waitForLoadState("networkidle");
        await page.waitForTimeout(400);
        const text = (await page.locator("body").innerText()).trim();
        check(res.status() === 200 && text.length > 20 && errors.length === 0, `${route}: status ${res.status()}, ${text.length} huruf, error konsol: ${errors.length}${errors.length ? " " + errors.join(" | ") : ""}`);
        await page.close();
      }
    } finally {
      await browser.close();
    }
  }

  // 9. Templat auth-server di aplikasi nyata: salin seperti petunjuk, tsc, lalu jalankan seed lewat tsx
  //    terhadap port tertutup (tanpa database). Membuktikan modul bisa dimuat di luar Next (tanpa
  //    server-only, env dari --env-file, tanpa top-level await); yang gagal hanya koneksinya.
  log("Templat auth-server: salin, tsc, seed lewat tsx");
  const T = "src/ui/niniworks/auth/server/";
  for (const [from, to] of [["db", "src/lib/db.ts"], ["auth-core", "src/lib/auth-core.ts"], ["nini-auth", "src/lib/nini-auth.ts"],
    ["session", "src/lib/session.ts"], ["actions", "src/app/auth-actions.ts"], ["drizzle.config", "drizzle.config.ts"], ["seed-admin", "scripts/seed-admin.ts"]]) {
    mkdirSync(dirname(join(appDir, to)), { recursive: true });
    cpSync(join(appDir, `${T}${from}.template.ts`), join(appDir, to));
  }
  mkdirSync(join(appDir, "src/app/api/auth/[...all]"), { recursive: true });
  writeFileSync(join(appDir, "src/app/api/auth/[...all]/route.ts"),
    `import { toNextJsHandler } from "better-auth/next-js";\nimport { auth } from "@/lib/nini-auth";\nexport const { GET, POST } = toNextJsHandler(auth);\n`);
  check(await run("npx", ["tsc", "--noEmit"], appDir), "tsc --noEmit lulus dengan templat auth-server tersalin");
  // Nilai uji saja: rahasia acak sekali pakai, database di port 1 (tertutup), SMTP kosong.
  writeFileSync(join(appDir, ".env"), [
    "APP_URL=http://localhost:3000",
    `BETTER_AUTH_SECRET=${Array.from({ length: 48 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]).join("")}`,
    "DATABASE_URL=postgresql://nini_uji@127.0.0.1:1/nini_uji",
    "",
  ].join("\n"));
  const seed = await new Promise((ok) => {
    let out = "";
    const p = spawn("npx", ["tsx", "--env-file=.env", "scripts/seed-admin.ts"], { cwd: appDir, env: { ...process.env, FIRST_ADMIN_EMAIL: "owner@toko.test" } });
    p.stdout.on("data", (b) => (out += b));
    p.stderr.on("data", (b) => (out += b));
    p.on("exit", (code) => ok({ code, out }));
    p.on("error", (e) => ok({ code: -1, out: String(e) }));
  });
  console.log(seed.out.trim());
  const moduleError = /Cannot find module|ERR_MODULE_NOT_FOUND|server-only|Top-level await|ERR_REQUIRE_ASYNC_MODULE|belum diisi/i.test(seed.out);
  check(seed.code === 1 && seed.out.includes("Seed gagal") && /ECONNREFUSED/.test(seed.out) && !moduleError,
    `seed-admin lewat tsx: modul termuat, env terbaca, gagal hanya di koneksi DB (kode ${seed.code})`);
} catch (e) {
  failures.push(String(e));
  console.error(e);
} finally {
  next?.kill();
  server?.close();
  if (process.env.KEEP) console.log(`Folder dipertahankan: ${work}`);
  else rmSync(work, { recursive: true, force: true });
}

console.log(failures.length ? `\nGAGAL (${failures.length}):\n- ${failures.join("\n- ")}` : "\nUji pasang lulus.");
process.exit(failures.length ? 1 : 0);
