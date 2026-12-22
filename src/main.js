import "./style.css";
import { createAirportScene } from "./scene.js";
import { ARP, loadAirfield } from "./airfield.js";
import { DELAY, fetchAircraft, ingest, sample } from "./traffic.js";
import { demoAircraft } from "./simulation.js";

const $ = id => document.getElementById(id);
const tracks = new Map();
let live = false, listed = 0;

const airport = createAirportScene($("scene"), now => {
  const list = live
    ? [...tracks].flatMap(([key, t]) => { const s = sample(t, now - DELAY); return s ? [{ key, id: t.id, type: t.type, ...s }] : []; })
    : demoAircraft(now);
  airport.setAircraft(list);
  if (now - listed > 1000) { listed = now; render(list); }
});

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
  try {
    ingest(tracks, await fetchAircraft());
    live = true;
    $("status").textContent = "LIVE ADS-B";
  } catch {
    live = false;
    $("status").textContent = "NO FEED · DEMO";
  }
  setTimeout(poll, 8000);
}

async function weather() {
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${ARP.lat}&longitude=${ARP.lon}&current=temperature_2m,wind_speed_10m,visibility&wind_speed_unit=kn`);
    const { current: c } = await r.json();
    $("temp").textContent = `${Math.round(c.temperature_2m)}°`;
    $("wind").textContent = Math.round(c.wind_speed_10m);
    $("vis").textContent = (c.visibility / 1000).toFixed(1);
  } catch { $("temp").textContent = $("wind").textContent = $("vis").textContent = "—"; }
  setTimeout(weather, 600000);
}

loadAirfield()
  .then(ways => { airport.setAirfield(ways); $("map-note").textContent = "OPENSTREETMAP GEOMETRY · NOT FOR NAVIGATION"; })
  .catch(() => { $("map-note").textContent = "MAP UNAVAILABLE · RELOAD TO RETRY"; });
$("view-reset").addEventListener("click", () => airport.reset());
window.addEventListener("pagehide", () => airport.dispose(), { once: true });
poll();
weather();