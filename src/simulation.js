import { toLocal } from "./airfield.js";

// Demo only: loops along the line between the published runway 13/31 thresholds.
const A = toLocal(33.9991667, 74.76), B = toLocal(33.9752778, 74.7875);
export function demoAircraft(now) {
  return [0, 0.5].map((offset, i) => {
    const k = (now / 90000 + offset) % 1;
    return { key: `demo${i}`, id: `DEMO${i + 1}`, type: "A320", state: "simulated",
      x: A.x + (B.x - A.x) * k, y: 0, z: A.z + (B.z - A.z) * k,
      heading: Math.atan2(B.x - A.x, -(B.z - A.z)) };
  });
}