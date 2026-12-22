import "./style.css";
import { createAirportScene } from "./scene.js";
import { createDemoTraffic } from "./simulation.js";

const traffic = createDemoTraffic();
const trafficList = document.querySelector("#traffic-list");
trafficList.innerHTML = traffic.map((item) => `
  <article class="traffic-row">
    <div class="traffic-main">
      <span class="plane-icon">✈</span>
      <div><div class="traffic-id">${item.id}</div><div class="traffic-type">${item.airline} · ${item.type}</div></div>
    </div>
    <span class="traffic-route">${item.route}</span>
  </article>
`).join("");
document.querySelector("#traffic-count").textContent = String(traffic.length).padStart(2, "0");

const sceneContainer = document.querySelector("#scene");
const airport = createAirportScene(sceneContainer, traffic);
document.querySelector("#view-reset").addEventListener("click", () => airport.reset());

window.addEventListener("pagehide", () => airport.dispose(), { once: true });
