const UPSTREAM = "https://api.adsb.lol";
const CACHE_SECONDS = 90;
const cors = () => ({
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin"
});
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors() });
    if (request.method !== "GET" || url.pathname !== "/aircraft") return new Response("Not found", { status: 404, headers: cors() });
    const lat = Number(url.searchParams.get("lat"));
    const lon = Number(url.searchParams.get("lon"));
    const radius = Number(url.searchParams.get("radius") ?? 40);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || !Number.isFinite(radius) || radius < 1 || radius > 100)
      return new Response("Invalid lat/lon/radius", { status: 400, headers: cors() });
    const upstreamUrl = UPSTREAM + "/v2/point/" + lat + "/" + lon + "/" + radius;
    const cacheKey = new Request(upstreamUrl, { method: "GET" });
    const cache = caches.default;
    const cached = await cache.match(cacheKey);
    if (cached) {
      const headers = new Headers(cached.headers);
      for (const [k, v] of Object.entries(cors())) headers.set(k, v);
      headers.set("X-Tiny-VISR-Cache", "HIT");
      return new Response(cached.body, { status: cached.status, headers });
    }
    const upstream = await fetch(upstreamUrl, { headers: { "Accept": "application/json", "User-Agent": "Tiny-VISR/1.0 hobby visualisation" } });
    const body = await upstream.text();
    const headers = new Headers({ ...cors(), "Content-Type": upstream.headers.get("Content-Type") ?? "application/json", "Cache-Control": "public, max-age=" + CACHE_SECONDS, "X-Tiny-VISR-Cache": "MISS" });
    const response = new Response(body, { status: upstream.status, headers });
    if (upstream.ok) ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  }
};
