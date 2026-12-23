import http from "node:http";

const HOST = process.env.BRIDGE_HOST || "127.0.0.1";
const PORT = Number(process.env.BRIDGE_PORT || 8787);
const RECEIVER_URL = process.env.RECEIVER_URL || "http://192.168.1.141/ac-list.php";
const ALLOWED_ORIGINS = new Set([
  "https://ums91.github.io",
  "http://localhost:5173",
  "http://127.0.0.1:5173"
]);

function decodeHtml(value = "") {
  return value
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

function cellText(html) {
  return decodeHtml(html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim());
}

function numberOrNull(value) {
  const match = String(value).replace(/,/g, "").match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
}

function parseAircraftTable(html) {
  const rows = [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(match => match[1]);
  if (!rows.length) throw new Error("Receiver page contains no HTML table rows");

  const parsed = rows.map(row => [...row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(cell => cellText(cell[1])));
  const headerIndex = parsed.findIndex(row => row.some(cell => /^hex$/i.test(cell)));
  if (headerIndex < 0) throw new Error("Could not find the Hex column in receiver table");

  const headers = parsed[headerIndex].map(value => value.toLowerCase());
  const column = name => headers.findIndex(value => value === name.toLowerCase());
  const idx = {
    hex: column("hex"),
    callsign: column("callsign"),
    lat: column("latitude"),
    lon: column("longitude"),
    altitude: column("altitude"),
    track: column("track"),
    speed: column("speed")
  };
  if (idx.hex < 0 || idx.lat < 0 || idx.lon < 0) throw new Error("Receiver table is missing required columns");

  const value = (row, key) => idx[key] >= 0 ? (row[idx[key]] ?? "") : "";
  return parsed.slice(headerIndex + 1).flatMap(row => {
    const hex = value(row, "hex").trim();
    if (!hex) return [];
    const lat = numberOrNull(value(row, "lat"));
    const lon = numberOrNull(value(row, "lon"));
    const altitude = numberOrNull(value(row, "altitude"));
    const speed = numberOrNull(value(row, "speed"));
    const track = numberOrNull(value(row, "track"));
    const callsign = value(row, "callsign").trim();
    return [{
      hex,
      flight: callsign === "-" ? "" : callsign,
      lat,
      lon,
      alt_baro: altitude,
      track,
      gs: speed,
      seen_pos: 0,
      t: "Unknown type"
    }];
  });
}

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.has(origin) ? origin : "null";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Private-Network": "true",
    "Vary": "Origin",
    "Cache-Control": "no-store"
  };
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || "";
  const headers = corsHeaders(origin);
  if (req.method === "OPTIONS") {
    res.writeHead(204, headers);
    return res.end();
  }

  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  if (req.method === "GET" && url.pathname === "/health") {
    res.writeHead(200, { ...headers, "Content-Type": "application/json" });
    return res.end(JSON.stringify({ ok: true, receiver: RECEIVER_URL }));
  }
  if (req.method !== "GET" || url.pathname !== "/aircraft") {
    res.writeHead(404, { ...headers, "Content-Type": "application/json" });
    return res.end(JSON.stringify({ error: "not_found" }));
  }
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    res.writeHead(403, { ...headers, "Content-Type": "application/json" });
    return res.end(JSON.stringify({ error: "origin_not_allowed" }));
  }

  try {
    const upstream = await fetch(RECEIVER_URL, {
      headers: { Accept: "text/html" },
      signal: AbortSignal.timeout(7000),
      cache: "no-store"
    });
    if (!upstream.ok) throw new Error(`Receiver HTTP ${upstream.status}`);
    const html = await upstream.text();
    const ac = parseAircraftTable(html);
    res.writeHead(200, { ...headers, "Content-Type": "application/json" });
    res.end(JSON.stringify({ ac, total: ac.length, source: "local-receiver", now: Date.now() }));
  } catch (error) {
    res.writeHead(502, { ...headers, "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "receiver_unavailable", detail: error.message }));
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Tiny VISR local receiver bridge listening at http://${HOST}:${PORT}`);
  console.log(`Reading aircraft table from ${RECEIVER_URL}`);
});
