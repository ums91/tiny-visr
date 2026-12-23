import { ARP, toLocal } from "./airfield.js";

const PROXY_URL = (import.meta.env?.VITE_ADSB_PROXY_URL ?? "").replace(/\/$/, "");
export const DELAY = 12000;
export const POLL_INTERVAL = 300000;
export let feedSource = "none";

const AIRLINES = [
  { prefixes: ["IGO"], code: "IGO", name: "IndiGo", color: 0x20205a, accent: 0xffc928 },
  { prefixes: ["AIC"], code: "AIC", name: "Air India", color: 0xc8102e, accent: 0xd5a64a },
  { prefixes: ["AXB", "AIX"], code: "AXB", name: "Air India Express", color: 0xf47721, accent: 0x1d315b },
  { prefixes: ["AKJ"], code: "AKJ", name: "Akasa Air", color: 0x6b2d83, accent: 0xe6a2c7 },
  { prefixes: ["SEJ"], code: "SEJ", name: "SpiceJet", color: 0xc8102e, accent: 0xf0b323 },
  { prefixes: ["VTI"], code: "VTI", name: "Vistara (legacy callsign)", color: 0x5b174b, accent: 0xb89a55 },
  { prefixes: ["GOW"], code: "GOW", name: "Go First (legacy callsign)", color: 0x24549a, accent: 0xffb52e }
];

export function identifyAirline(callsign = "") {
  const normalized = String(callsign).toUpperCase().replace(/[^A-Z0-9]/g, "");
  return AIRLINES.find(airline => airline.prefixes.some(prefix => normalized.startsWith(prefix)))
    ?? { code: "UNK", name: "Unidentified", color: 0x687783, accent: 0xb8c2ca };
}

export async function fetchAircraft() {
  if (!PROXY_URL) throw new Error("ADS-B proxy URL is missing. Set GitHub Actions variable ADSB_PROXY_URL and redeploy.");
  const url = new URL(PROXY_URL + "/aircraft");
  url.searchParams.set("lat", String(ARP.lat));
  url.searchParams.set("lon", String(ARP.lon));
  url.searchParams.set("radius", "40");
  const response = await fetch(url, { signal: AbortSignal.timeout(12000), cache: "no-store" });
  if (response.status === 429) throw new Error("ADS-B provider rate limit reached; retry later");
  if (!response.ok) throw new Error("ADS-B proxy HTTP " + response.status);
  const payload = await response.json();
  if (!Array.isArray(payload.ac)) throw new Error("ADS-B response missing aircraft array");
  feedSource = "adsb.lol";
  return payload.ac;
}

export function ingest(tracks, list, now = Date.now()) {
  for (const a of list) {
    if (a.lat == null || a.lon == null) continue;
    const hex = a.hex ?? a.icao24 ?? a.id;
    if (!hex) continue;
    const t = tracks.get(hex) ?? { fixes: [] };
    const seen = Number(a.seen_pos ?? a.seen ?? 0);
    const at = now - (Number.isFinite(seen) ? seen : 0) * 1000;
    const callsign = a.flight?.trim() || a.callsign?.trim() || "";
    const airline = identifyAirline(callsign);
    t.id = callsign || a.r || hex;
    t.callsign = callsign;
    t.airline = airline.name;
    t.airlineCode = airline.code;
    t.airlineColor = airline.color;
    t.airlineAccent = airline.accent;
    t.type = a.t ?? a.type ?? "Unknown type";
    const ground = a.alt_baro === "ground" || a.on_ground === true;
    const altitudeFt = ground ? 0 : Number(a.alt_geom ?? a.alt_baro ?? a.altitude ?? 5487);
    const alt = ground ? 0 : Math.max(0, altitudeFt - 5487) * 0.3048;
    const speed = Number(a.gs ?? a.airspeed ?? 0);
    const track = Number(a.track ?? a.true_heading ?? 0);
    if (!t.fixes.length || at > t.fixes.at(-1).at + 500) {
      t.fixes.push({ ...toLocal(Number(a.lat), Number(a.lon)), y: alt, at, ground, speed: (Number.isFinite(speed) ? speed : 0) * 0.5144, track: Number.isFinite(track) ? track : 0 });
      t.fixes = t.fixes.slice(-20);
    }
    tracks.set(hex, t);
  }
  for (const [hex, t] of tracks) if (now - t.fixes.at(-1).at > 240000) tracks.delete(hex);
}

export function sample(track, when) {
  const f = track.fixes;
  const i = f.findIndex(p => p.at >= when);
  if (i === 0) return null;
  if (i > 0) {
    const a = f[i - 1], b = f[i], k = (when - a.at) / (b.at - a.at);
    const mix = key => a[key] + (b[key] - a[key]) * k;
    const moved = Math.hypot(b.x - a.x, b.z - a.z) > 2;
    return { x: mix("x"), y: mix("y"), z: mix("z"), ground: b.ground, heading: moved ? Math.atan2(b.x - a.x, -(b.z - a.z)) : (b.track ?? 0) * Math.PI / 180, state: Math.min(when - a.at, b.at - when) < 1500 ? "observed" : "predicted" };
  }
  const p = f.at(-1), h = (p.track ?? 0) * Math.PI / 180;
  const d = p.speed * Math.min((when - p.at) / 1000, 150);
  return { x: p.x + Math.sin(h) * d, y: p.y, z: p.z - Math.cos(h) * d, ground: p.ground, heading: h, state: when - p.at < 1500 ? "observed" : "predicted" };
}
