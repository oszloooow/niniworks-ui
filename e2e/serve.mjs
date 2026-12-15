// Server statis minimal untuk folder out/ (hasil `next build`), khusus test.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml",
  ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8",
};

createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname));
  const file = join("out", path, path.endsWith("/") ? "index.html" : "");
  try {
    const body = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream", "content-length": body.length });
    res.end(body);
  } catch {
    // Seperti hosting statis: alamat yang tidak ada dijawab 404.html.
    const body = await readFile(join("out", "404.html")).catch(() => Buffer.alloc(0));
    res.writeHead(404, { "content-type": "text/html; charset=utf-8", "content-length": body.length });
    res.end(body);
  }
}).listen(Number(process.argv[2]), "127.0.0.1");
