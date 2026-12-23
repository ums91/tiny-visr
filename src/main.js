import "./style.css";
import { createAirportScene } from "./scene.js";
import { ARP, loadAirfield } from "./airfield.js";
import { DELAY, POLL_INTERVAL, fetchAircraft, ingest, sample } from "./traffic.js";
import { demoAircraft } from "./simulation.js";

const $ = id => document.getElementById(id);
const tracks = new Map();
let live = false, listed = 0, airport = null;

function render(list) {
  $("traffic-count").textContent = list.length;
  $("traffic-kind").textContent = live ? "LIVE FEED" : "SIMULATED";
  $("traffic-list").replaceChildren(...list.map(a => {
    const row = document.createElement("article"), name = document.createElement("div"), tag = document.createElement("span");
    row.className = "traffic-row";
    name.textContent = `${a.id} · ${a.type}`;
    tag.className = "traffic-route";
    tag.textContent = a.state.toUpperCase();
    row.append(name, tag);
    return row;
  }));
}

async function poll() {
  // Never leave the header in CONNECTING while waiting for the first feed.
  $("status").textContent = "CHECKING ADS-B";
  let settled = false;
  const watchdog = setTimeout(() => {
    if (!settled) {
      live = false;
      $("status").textContent = "NO FEED · DEMO";
    }
  }, 9000);
  try {
    ingest(tracks, await fetchAircraft());
    settled = true;
    live = true;
    $("status").textContent = "LIVE · ADS-B.LOL";
  } catch (error) {
    settled = true;
    live = false;
    console.warn("ADS-B feed unavailable; showing demo traffic:", error);
    $("status").textContent = "NO FEED · DEMO";
  } finally {
    clearTimeout(watchdog);
  }
  setTimeout(poll, POLL_INTERVAL);
}

async function weather() {
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${ARP.lat}&longitude=${ARP.lon}&current=temperature_2m,wind_speed_10m,visibility&wind_speed_unit=kn`);
    if (!r.ok) throw new Error(`Weather ${r.status}`);
    const { current: c } = await r.json();
    if (!c) throw new Error("Weather response has no current conditions");
    $("temp").textContent = `${Math.round(c.temperature_2m)}°`;
    $("wind").textContent = Math.round(c.wind_speed_10m);
    $("vis").textContent = (c.visibility / 1000).toFixed(1);
  } catch {
    $("temp").textContent = $("wind").textContent = $("vis").textContent = "—";
  }
  setTimeout(weather, 600000);
}

// Start independent data services before WebGL setup. A renderer failure must
// never leave the whole dashboard stuck at CONNECTING.
poll();
weather();

try {
  airport = createAirportScene($("scene"), now => {
    const list = live
      ? [...tracks].flatMap(([key, t]) => { const s = sample(t, now - DELAY); return s ? [{ key, id: t.id, type: t.type, ...s }] : []; })
      : demoAircraft(now);
    airport?.setAircraft(list);
    if (now - listed > 1000) { listed = now; render(list); }
  });
} catch (error) {
  console.error("Tiny VISR 3D renderer failed to initialize:", error);
  $("map-note").textContent = "3D VIEW UNAVAILABLE · DATA SERVICES STILL RUNNING";
}

loadAirfield()
  .then(ways => {
    airport?.setAirfield(ways);
    if (airport) $("map-note").textContent = "AAI RUNWAY + OSM CANDIDATE GEOMETRY · NOT FOR NAVIGATION";
  })
  .catch(error => {
    console.error("Tiny VISR airfield geometry failed to load:", error);
    $("map-note").textContent = "AAI RUNWAY REFERENCE · OSM MAP DATA UNAVAILABLE";
  });

$("view-reset").addEventListener("click", () => airport?.reset());
window.addEventListener("pagehide", () => airport?.dispose(), { once: true });
