// Local metres around the published VISR reference point. x = east, z = south.
export const ARP = { lat: 33.9877778, lon: 74.7744444 };
const M = 111320;
export const toLocal = (lat, lon) => ({
  x: (lon - ARP.lon) * M * Math.cos(ARP.lat * Math.PI / 180),
  z: -(lat - ARP.lat) * M
});

const KEY = "visr-osm-v2";
const BBOX = "(33.96,74.73,34.02,74.82)";
const QUERY = `[out:json][timeout:75];(
  way["aeroway"]${BBOX};
  way["building"]${BBOX};
  way["natural"~"wood|scrub"]${BBOX};
  way["landuse"~"forest|grass|meadow"]${BBOX};
  way["leisure"="park"]${BBOX};
  node["natural"="tree"]${BBOX};
  node["aeroway"~"parking_position|holding_position"]${BBOX};
);out tags geom;`;

function normalize(element) {
  const tags = element.tags ?? {};
  const geometry = element.geometry ?? (Number.isFinite(element.lat) ? [{ lat: element.lat, lon: element.lon }] : []);
  if (!geometry.length) return null;
  const kind = tags.aeroway ?? (tags.building ? "building" : tags.natural ?? tags.landuse ?? tags.leisure ?? "other");
  return {
    id: element.id,
    elementType: element.type,
    kind,
    tags,
    points: geometry.map(p => toLocal(p.lat, p.lon))
  };
}

// OSM is candidate geometry, not surveyed or operational airport data.
export async function loadAirfield() {
  try {
    const cached = JSON.parse(localStorage.getItem(KEY));
    if (cached && Date.now() - cached.at < 604800000 && cached.features?.length) return cached.features;
  } catch {}

  const res = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    body: new URLSearchParams({ data: QUERY }),
    signal: AbortSignal.timeout(85000)
  });
  if (!res.ok) throw new Error(`Overpass ${res.status}`);
  const payload = await res.json();
  const features = (payload.elements ?? []).map(normalize).filter(Boolean);
  if (!features.some(feature => feature.kind === "runway")) throw new Error("No runway in OSM reply");
  try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), features })); } catch {}
  return features;
}
