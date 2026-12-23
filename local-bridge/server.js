import http from "node:http";

const HOST = process.env.BRIDGE_HOST || "127.0.0.1";
const PORT = Number(process.env.BRIDGE_PORT || 8787);
const RECEIVER_URL = process.env.RECEIVER_URL || "http://192.168.1.141/flights.js";
const ALLOWED_ORIGINS = new Set([
  "https://ums91.github.io",
  "http://localhost:5173",
  "http://127.0.0.1:5173"
]);

function numberOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/**
 * FR24's /flights.js endpoint returns JSONP containing JavaScript array
 * literals. Empty array slots (for example, value,,0) are legal JavaScript
 * but invalid JSON, so normalize those slots before parsing.
 */
function parseAircraftFeed(source) {
  const match = String(source).trim().match(/^fr24_callback\s*\(([\s\S]*)\)\s*;?$/);
  if (!match) throw new Error("Receiver feed is not a fr24_callback JSONP response");

  const jsonText = match[1].replace(/,\s*,/g, ",null,");
  let data;
  try {
    data = JSON.parse(jsonText);
  } catch (error) {
    throw new Error(`Could not parse FR24 feed: ${error.message}`);
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("FR24 feed payload is not an aircraft object");
  }

  return Object.entries(data).flatMap(([key, aircraft]) => {
    if (!Array.isArray(aircraft)) return [];
    const hex = String(aircraft[0] ?? key).trim().toUpperCase();
    if (!hex) return [];

    const rawLat = numberOrNull(aircraft[1]);
    const rawLon = numberOrNull(aircraft[2]);
    const hasPosition =
      rawLat !== null && rawLon !== null &&
      rawLat >= -90 && rawLat <= 90 &&
      rawLon >= -180 && rawLon <= 180 &&
      !(rawLat === 0 && rawLon === 0);

    return [{
      hex,
      flight: String(aircraft[16] ?? "").trim(),
      lat: hasPosition ? rawLat : null,
      lon: hasPosition ? rawLon : null,
      track: numberOrNull(aircraft[3]),
      alt_baro: numberOrNull(aircraft[4]),
      gs: numberOrNull(aircraft[5]),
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
      headers: { Accept: "application/javascript, text/javascript, */*" },
      signal: AbortSignal.timeout(7000),
      cache: "no-store"
    });
    if (!upstream.ok) throw new Error(`Receiver HTTP ${upstream.status}`);
    const script = await upstream.text();
    const ac = parseAircraftFeed(script);
    res.writeHead(200, { ...headers, "Content-Type": "application/json" });
    res.end(JSON.stringify({ ac, total: ac.length, source: "local-receiver", now: Date.now() }));
  } catch (error) {
    res.writeHead(502, { ...headers, "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "receiver_unavailable", detail: error.message }));
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Tiny VISR local receiver bridge listening at http://${HOST}:${PORT}`);
  console.log(`Reading aircraft feed from ${RECEIVER_URL}`);
});
