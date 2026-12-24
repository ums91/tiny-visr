import { ARP, toLocal } from "./airfield.js";

const PROXY_URL = (import.meta.env?.VITE_ADSB_PROXY_URL ?? "").replace(/\/$/, "");
const LOCAL_BRIDGE_URL = (import.meta.env?.VITE_LOCAL_BRIDGE_URL ?? "http://127.0.0.1:8787").replace(/\/$/, "");
export const DELAY = 12000;
// The local receiver is inexpensive on the LAN. The public fallback is deliberately polled less often.
export const LOCAL_POLL_INTERVAL = 15000;
export const ADSB_FALLBACK_POLL_INTERVAL = 90000;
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

async function readAircraft(url, label) {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000), cache: "no-store" });
  if (!response.ok) throw new Error(label + " HTTP " + response.status);
  const payload = await response.json();
  if (!Array.isArray(payload.ac)) throw new Error(label + " response missing aircraft array");
  return payload.ac;
}

export async function fetchAircraft() {
  const errors = [];
  try {
    const aircraft = await readAircraft(LOCAL_BRIDGE_URL + "/aircraft", "Local receiver bridge");
    feedSource = "local-receiver";
    return aircraft;
  } catch (error) {
    errors.push("local receiver: " + error.message);
  }

  if (PROXY_URL) {
    try {
      const url = new URL(PROXY_URL + "/aircraft");
      url.searchParams.set("lat", String(ARP.lat));
      url.searchParams.set("lon", String(ARP.lon));
      url.searchParams.set("radius", "40");
      const aircraft = await readAircraft(url, "ADS-B proxy");
      feedSource = "adsb.lol";
      return aircraft;
    } catch (error) {
      errors.push("adsb.lol: " + error.message);
    }
  }

  feedSource = "none";
  throw new Error(errors.join("; "));
}

export function nextPollInterval() {
  return feedSource === "local-receiver" ? LOCAL_POLL_INTERVAL : ADSB_FALLBACK_POLL_INTERVAL;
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
    t.hex = hex;
    t.callsign = callsign;
    t.airline = airline.name;
    t.airlineCode = airline.code;
    t.airlineColor = airline.color;
    t.airlineAccent = airline.accent;
    t.type = a.t ?? a.type ?? "Unknown type";
    const ground = a.alt_baro === "ground" || a.on_ground === true;
    const rawAltitude = a.alt_geom ?? a.alt_baro ?? a.altitude;
    const altitudeFt = rawAltitude == null ? NaN : Number(rawAltitude);
    // Keep altitude relative to the published airport elevation; do not invent a
    // field-elevation value when the receiver has no altitude measurement.
    const alt = ground ? 0 : Number.isFinite(altitudeFt)
      ? Math.max(0, altitudeFt - 5487) * 0.3048
      : 0;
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
