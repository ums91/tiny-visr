import { ARP, toLocal } from "./airfield.js";

// Direct endpoint works on GitHub Pages; VITE_ADSB_URL can override it for a proxy.
const BASE = import.meta.env?.VITE_ADSB_URL ?? "https://api.adsb.lol";
export const DELAY = 12000; // draw in the past so there is usually a next report to glide to

export async function fetchAircraft() {
  const res = await fetch(`${BASE}/v2/point/${ARP.lat}/${ARP.lon}/40`, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`ADS-B ${res.status}`);
  return (await res.json()).ac ?? [];
}

export function ingest(tracks, list, now = Date.now()) {
  for (const a of list) {
    if (a.lat == null || a.lon == null) continue;
    const t = tracks.get(a.hex) ?? { fixes: [] };
    const at = now - (a.seen_pos ?? 0) * 1000;
    t.id = a.flight?.trim() || a.r || a.hex;
    t.type = a.t ?? "Unknown type";
    const ground = a.alt_baro === "ground";
    // Ground reports carry a string altitude; never run it through numeric conversion.
    const altitudeFt = ground ? 0 : Number(a.alt_geom ?? a.alt_baro ?? 5487);
    const alt = ground ? 0 : Math.max(0, altitudeFt - 5487) * 0.3048;
    if (!t.fixes.length || at > t.fixes.at(-1).at + 500) {
      t.fixes.push({ ...toLocal(a.lat, a.lon), y: alt, at, ground, speed: (a.gs ?? 0) * 0.5144, track: a.track ?? a.true_heading });
      t.fixes = t.fixes.slice(-20);
    }
    tracks.set(a.hex, t);
  }
  for (const [hex, t] of tracks) if (now - t.fixes.at(-1).at > 90000) tracks.delete(hex);
}

// Position at time when: observed on a report, predicted between or beyond them.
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
  const d = p.speed * Math.min((when - p.at) / 1000, 15); // never coast more than 15 s
  return { x: p.x + Math.sin(h) * d, y: p.y, z: p.z - Math.cos(h) * d, ground: p.ground, heading: h,
    state: when - p.at < 1500 ? "observed" : "predicted" };
}
