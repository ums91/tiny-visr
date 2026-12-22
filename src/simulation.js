const DEMO_TRAFFIC = [
  { id: "TVR101", type: "A320", airline: "DEMO AIR", color: 0x77d7ff, route: "APRON → RUNWAY" },
  { id: "TVR202", type: "B738", airline: "DEMO AIR", color: 0xffc878, route: "TAXIWAY → APRON" },
  { id: "TVR303", type: "ATR72", airline: "DEMO CONNECT", color: 0xb8a2ff, route: "PARKING → TAXIWAY" }
];

export function createDemoTraffic() {
  return DEMO_TRAFFIC.map((item, index) => ({
    ...item,
    provenance: "simulated",
    phase: index * 2.1,
    speed: 0.12 + index * 0.025
  }));
}

export function updateDemoTraffic(traffic, elapsed) {
  for (const aircraft of traffic) {
    aircraft.phase = (aircraft.phase + elapsed * aircraft.speed) % (Math.PI * 2);
  }
}
