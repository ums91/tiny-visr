// Local metres around the published VISR reference point. x = east, z = south.
export const ARP = { lat: 33.9877778, lon: 74.7744444 };
const M = 111320;
export const toLocal = (lat, lon) => ({
  x: (lon - ARP.lon) * M * Math.cos(ARP.lat * Math.PI / 180),
  z: -(lat - ARP.lat) * M
});

const KEY = "visr-osm-v1";
const QUERY = `[out:json][timeout:60];(way["aeroway"](33.96,74.73,34.02,74.82);way["building"](33.975,74.76,34.0,74.8););out geom;`;

// OpenStreetMap airfield, cached for a week. Throws if unavailable.
export async function loadAirfield() {
  try {
    const c = JSON.parse(localStorage.getItem(KEY));
    if (c && Date.now() - c.at < 6048e5) return c.ways;
  } catch {}
  const res = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", body: new URLSearchParams({ data: QUERY }) });
  if (!res.ok) throw new Error(`Overpass ${res.status}`);
  const ways = (await res.json()).elements.filter(e => e.geometry).map(e => ({
    kind: e.tags?.aeroway ?? "building",
    points: e.geometry.map(p => toLocal(p.lat, p.lon))
  }));
  if (!ways.some(w => w.kind === "runway")) throw new Error("No runway in OSM reply");
  try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), ways })); } catch {}
  return ways;
}