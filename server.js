import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, "dist");
const host = process.env.HOST ?? "0.0.0.0";
const port = Number(process.env.PORT ?? 4173);
const feedUrl = process.env.LOCAL_ADSB_URL ?? "http://127.0.0.1/ac-list.php";
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
  ".ico": "image/x-icon", ".json": "application/json; charset=utf-8" };

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host ?? "localhost"}`);
    if (url.pathname === "/api/ac-list") {
      const upstream = await fetch(feedUrl, { signal: AbortSignal.timeout(5000), cache: "no-store" });
      if (!upstream.ok) throw new Error(`Aircraft page returned HTTP ${upstream.status}`);
      const body = await upstream.text();
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      res.end(body);
      return;
    }
    const requestPath = decodeURIComponent(url.pathname);
    const relative = requestPath.startsWith("/tiny-visr/") ? requestPath.slice("/tiny-visr/".length) : requestPath.replace(/^\\/+/, "");
    const candidate = path.resolve(dist, relative || "index.html");
    if (candidate !== dist && !candidate.startsWith(dist + path.sep)) {
      res.writeHead(403); res.end("Forbidden"); return;
    }
    let file = candidate;
    try { if ((await stat(file)).isDirectory()) file = path.join(file, "index.html"); }
    catch { file = path.join(dist, "index.html"); }
    const body = await readFile(file);
    res.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" });
    res.end(body);
  } catch (error) {
    res.writeHead(502, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
    res.end(`Local aircraft proxy error: ${error.message}`);
  }
}).listen(port, host, () => {
  console.log(`Tiny VISR LAN server listening on http://${host}:${port}`);
  console.log(`Aircraft source: ${feedUrl}`);
});
