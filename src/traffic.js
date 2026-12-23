import { ARP, toLocal } from "./airfield.js";

const PUBLIC_BASE = import.meta.env?.VITE_ADSB_URL ?? "https://api.adsb.lol";
export const DELAY = 12000;
export let feedSource = "none";

const clean = value => String(value ?? "").trim();
const key = value => clean(value).toLowerCase().replace(/[^a-z0-9]/g, "");
const aliases = {
  hex: ["hex", "icao", "icaocode", "icaohex", "hexcode", "icao24"],
  flight: ["callsign", "flight", "flightid", "ident", "registration", "reg"],
  lat: ["lat", "latitude", "latitude deg", "latitudedeg"],
  lon: ["lon", "lng", "longitude", "long", "longitudedeg"],
  altitude: ["altitude", "alt", "altitudeft", "altitude feet", "altft", "baroaltitude"],
  track: ["track", "heading", "course", "bearing"],
  speed: ["airspeed", "groundspeed", "speed", "gs", "knots", "speedknots"]
};
function columnIndex(headers, field) {
  return headers.findIndex(h => aliases[field].map(key).includes(key(h)));
}
function parseAircraftTable(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  for (const table of doc.querySelectorAll("table")) {
    const rows = [...table.querySelectorAll("tr")].map(row =>
      [...row.querySelectorAll("th,td")].map(cell => clean(cell.textContent))
    ).filter(row => row.length);
    if (rows.length < 2) continue;
    let headerAt = rows.findIndex(row => columnIndex(row, "lat") >= 0 && columnIndex(row, "lon") >= 0);
    if (headerAt < 0) continue;
    const headers = rows[headerAt].map(key);
    const indexes = Object.fromEntries(Object.keys(aliases).map(field => [field, columnIndex(headers, field)]));
    if (indexes.lat < 0 || indexes.lon < 0) continue;
    const result = [];
    for (const row of rows.slice(headerAt + 1)) {
      const get = field => indexes[field] >= 0 ? clean(row[indexes[field]]) : "";
      const lat = Number(get("lat")), lon = Number(get("lon"));
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
      const hex = get("hex") || `local-${result.length}`;
      const altitude = Number(get("altitude").replace(/[^0-9.-]/g, ""));
      const track = Number(get("track").replace(/[^0-9.-]/g, ""));
      const speed = Number(get("speed").replace(/[^0-9.-]/g, ""));
      result.push({
        hex,
        flight: get("flight"),
        lat, lon,
        alt_baro: Number.isFinite(altitude) ? altitude : 0,
        track: Number.isFinite(track) ? track : 0,
        gs: Number.isFinite(speed) ? speed : 0
      });
    }
    if (result.length) return result;
  }
  throw new Error("Local aircraft page: no table with recognised latitude/longitude columns");
}

async function fetchLocalAircraft() {
  const response = await fetch("/api/ac-list", { signal: AbortSignal.timeout(5000), cache: "no-store" });
  if (!response.ok) throw new Error(`Local feed ${response.status}`);
  const html = await response.text();
  return parseAircraftTable(html);
}
async function fetchPublicAircraft() {
  const response = await fetch(`${PUBLIC_BASE}/v2/point/${ARP.lat}/${ARP.lon}/40`, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Public ADS-B ${response.status}`);
  return (await response.json()).ac ?? [];
}

export async function fetchAircraft() {
  try {
    const aircraft = await fetchLocalAircraft();
    feedSource = "local";
    return aircraft;
  } catch (localError) {
    try {
      const aircraft = await fetchPublicAircraft();
      feedSource = "public";
      return aircraft;
    } catch (publicError) {
      feedSource = "none";
      throw new AggregateError([localError, publicError], "Local and public aircraft feeds unavailable");
    }
  }
}

export function ingest(tracks, list, now = Date.now()) {
  for (const a of list) {
    if (a.lat == null || a.lon == null) continue;
    const hex = a.hex ?? a.icao24 ?? a.id;
    if (!hex) continue;
    const t = tracks.get(hex) ?? { fixes: [] };
    const seen = Number(a.seen_pos ?? a.seen ?? 0);
    const at = now - (Number.isFinite(seen) ? seen : 0) * 1000;
    t.id = a.flight?.trim() || a.callsign?.trim() || a.r || hex;
    t.type = a.t ?? a.type ?? "Unknown type";
    const ground = a.alt_baro === "ground" || a.on_ground === true;
    const altitudeFt = ground ? 0 : Number(a.alt_geom ?? a.alt_baro ?? a.altitude ?? 5487);
    const alt = ground ? 0 : Math.max(0, altitudeFt - 5487) * 0.3048;
    const speed = Number(a.gs ?? a.airspeed ?? 0);
    const track = Number(a.track ?? a.true_heading ?? 0);
    if (!t.fixes.length || at > t.fixes.at(-1).at + 500) {
      t.fixes.push({ ...toLocal(Number(a.lat), Number(a.lon)), y: alt, at, ground,
        speed: (Number.isFinite(speed) ? speed : 0) * 0.5144,
        track: Number.isFinite(track) ? track : 0 });
      t.fixes = t.fixes.slice(-20);
    }
    tracks.set(hex, t);
  }
  for (const [hex, t] of tracks) if (now - t.fixes.at(-1).at > 90000) tracks.delete(hex);
}

export function sample(track, when) {
  const f = track.fixes;
  const i = f.findIndex(p => p.at >= when);
  if (i === 0) return null;
  if (i > 0) {
    const a = f[i - 1], b = f[i], k = (when - a.at) / (b.at - a.at);
    const mix = key => a[key] + (b[key] - a[key]) * k;
    const moved = Math.hypot(b.x - a.x, b.z - a.z) > 2;
    return { x: mix("x"), y: mix("y"), z: mix("z"), ground: b.ground,
      heading: moved ? Math.atan2(b.x - a.x, -(b.z - a.z)) : (b.track ?? 0) * Math.PI / 180,
      state: Math.min(when - a.at, b.at - when) < 1500 ? "observed" : "predicted" };
  }
  const p = f.at(-1), h = (p.track ?? 0) * Math.PI / 180;
  const d = p.speed * Math.min((when - p.at) / 1000, 15);
  return { x: p.x + Math.sin(h) * d, y: p.y, z: p.z - Math.cos(h) * d, ground: p.ground, heading: h,
    state: when - p.at < 1500 ? "observed" : "predicted" };
}
