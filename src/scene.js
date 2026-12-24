import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { toLocal } from "./airfield.js";

const K = 0.1;
const flat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, ...extra });

export function createAirportScene(container, onFrame) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9db2bd);
  scene.fog = new THREE.Fog(0x9db2bd, 500, 1100);

  // Tiny BLR-inspired miniature presentation: parallel projection from 45 degrees.
  const camera = new THREE.OrthographicCamera(-260, 260, 260, -260, 0.1, 1800);
  camera.position.set(0, 430, 430);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enableRotate = false;
  controls.enablePan = true;
  controls.minZoom = 0.65;
  controls.maxZoom = 12;

  scene.add(new THREE.HemisphereLight(0xe7f2ff, 0x68715e, 2.25));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
  sun.position.set(-180, 260, 120);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -360;
  sun.shadow.camera.right = 360;
  sun.shadow.camera.top = 360;
  sun.shadow.camera.bottom = -360;
  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1100, 950),
    flat(0x788d73)
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.4;
  ground.receiveShadow = true;
  scene.add(ground);

  // Soft green airport perimeter panels and low wooded ridges, kept deliberately subdued.
  const terrainMat = flat(0x6f856d);
  for (let i = 0; i < 14; i++) {
    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(22 + (i % 4) * 5, 30 + (i % 3) * 7, 9 + (i % 4) * 3, 7), terrainMat);
    const angle = i / 14 * Math.PI * 2;
    ridge.position.set(Math.cos(angle) * (390 + (i % 3) * 30), 2, Math.sin(angle) * (330 + (i % 4) * 22));
    ridge.scale.set(1.8, 1, 0.7);
    ridge.castShadow = true;
    scene.add(ridge);
  }

  const mats = {
    runway: flat(0x343a40), taxiway: flat(0xb2ad9f), apron: flat(0xaaaead),
    terminal: flat(0xd7d5cc), hangar: flat(0x8998a0), building: flat(0xbab8ac)
  };
  const marking = flat(0xf2f0e6);
  const darkGlass = new THREE.MeshStandardMaterial({ color: 0x426274, roughness: 0.34, metalness: 0.12 });
  const roofMat = flat(0x8b9698);
  const Kp = p => ({ x: p.x * K, z: p.z * K });

  // Published AAI runway threshold reference geometry.
  const threshold13 = Kp(toLocal(33.9991667, 74.76));
  const threshold31 = Kp(toLocal(33.9752778, 74.7875));
  const dx = threshold31.x - threshold13.x, dz = threshold31.z - threshold13.z;
  const runwayLength = Math.hypot(dx, dz);
  const runwayCenter = { x: (threshold13.x + threshold31.x) / 2, z: (threshold13.z + threshold31.z) / 2 };
  const runwayAngle = -Math.atan2(dz, dx);
  const runway = new THREE.Mesh(new THREE.BoxGeometry(runwayLength, 0.18, 4.6), mats.runway);
  runway.position.set(runwayCenter.x, 0.02, runwayCenter.z);
  runway.rotation.y = runwayAngle;
  runway.receiveShadow = true;
  scene.add(runway);

  // Scaled runway markings based on the published 3,658 x 46 m runway.
  // Along-runway dimensions use local X; lateral dimensions use local Z.
  function runwayMark(along, lateral, lengthM, widthM, y = 0.145) {
    const mark = new THREE.Mesh(
      new THREE.BoxGeometry(lengthM * K, 0.035, widthM * K),
      marking
    );
    mark.position.set(runwayCenter.x, y, runwayCenter.z);
    mark.rotation.y = runwayAngle;
    mark.translateX(along * K);
    mark.translateZ(lateral * K);
    scene.add(mark);
    return mark;
  }

  // Centreline: 30 m painted dashes with 20 m gaps.
  for (let along = -runwayLength / 2 + 25 * K; along < runwayLength / 2 - 20 * K; along += 50 * K) {
    runwayMark(along / K, 0, 30, 0.9, 0.145);
  }

  // Continuous 0.3 m runway edge lines.
  for (const side of [-1, 1]) {
    runwayMark(0, side * 22.85, runwayLength / K - 30, 0.3, 0.145);
  }

  // Threshold piano keys: 12 longitudinal bars, each 30 m x 1.8 m.
  // The bars are distributed symmetrically across the 45 m runway width.
  const thresholdOffsets = Array.from({ length: 12 }, (_, i) => (i - 5.5) * 3.75);
  for (const end of [-1, 1]) {
    for (const lateral of thresholdOffsets) {
      runwayMark(end * (runwayLength / K / 2 - 18), lateral, 30, 1.8, 0.155);
    }

    // Standard aiming-point blocks, 400 m from each threshold.
    for (const side of [-1, 1]) {
      runwayMark(end * (runwayLength / K / 2 - 400), side * 7.5, 45, 6, 0.16);
    }

    // Touchdown-zone pairs at 300 m intervals from the threshold.
    // Each pair is progressively shorter in visual emphasis.
    for (let distance = 300; distance <= 900; distance += 150) {
      const along = end * (runwayLength / K / 2 - distance);
      const pairWidth = distance <= 600 ? 1.8 : 1.2;
      const pairLength = distance <= 600 ? 3 : 2.4;
      for (const side of [-1, 1]) {
        runwayMark(along, side * 7.5, pairLength, pairWidth, 0.155);
      }
    }

    // Threshold/end lights spaced along both runway edges.
    for (const side of [-1, 1]) {
      for (let lateral = -21; lateral <= 21; lateral += 6) {
        const light = new THREE.Mesh(
          new THREE.BoxGeometry(0.13, 0.09, 0.13),
          flat(0xe8f3f5, { emissive: 0x9bbfc5, emissiveIntensity: 0.55 })
        );
        light.position.set(runwayCenter.x, 0.17, runwayCenter.z);
        light.rotation.y = runwayAngle;
        light.translateX(end * (runwayLength / 2 - 1.2));
        light.translateZ(side * lateral * K);
        scene.add(light);
      }
    }
  }
  // Runway edge lights follow both long edges at regular 60 m spacing.
  for (let along = -runwayLength / 2 + 30 * K; along <= runwayLength / 2 - 30 * K; along += 60 * K) {
    for (const side of [-1, 1]) {
      const edgeLight = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.09, 0.12),
        flat(0xeaf4f5, { emissive: 0xa9cbd0, emissiveIntensity: 0.5 })
      );
      edgeLight.position.set(runwayCenter.x, 0.16, runwayCenter.z);
      edgeLight.rotation.y = runwayAngle;
      edgeLight.translateX(along);
      edgeLight.translateZ(side * 23 * K);
      scene.add(edgeLight);
    }
  }

  function addBuilding(points, kind) {
    const mat = mats[kind];
    if (!mat || points.length < 4) return;
    const p = points.map(q => new THREE.Vector2(q.x * K, -q.z * K));
    const shape = new THREE.Shape(p);
    const h = kind === "terminal" ? 1.8 : kind === "hangar" ? 1.15 : 0.75;
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.06;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    if (kind === "terminal") {
      // Low roof cap, glazed landside/apron facade and rooftop plant.
      const xs = p.map(v => v.x), zs = p.map(v => v.y);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
      const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX, 0.18, maxZ - minZ), roofMat);
      roof.position.set(cx, h + 0.17, -cz);
      roof.castShadow = true;
      scene.add(roof);
      const span = Math.max(maxX - minX, maxZ - minZ);
      const facade = new THREE.Mesh(new THREE.BoxGeometry(span * 0.72, 0.65, 0.035), darkGlass);
      facade.position.set(cx, 0.58, -maxZ - 0.02);
      scene.add(facade);
      for (let i = 0; i < 5; i++) {
        const plant = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.28, 0.7), flat(0x778184));
        plant.position.set(cx - span * 0.28 + i * span * 0.14, h + 0.36, -cz);
        scene.add(plant);
      }
      // Jet-bridge-like covered piers facing the apron.
      for (let i = 0; i < 3; i++) {
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.42, 0.48), flat(0xc5c9c7));
        bridge.position.set(cx - span * 0.25 + i * span * 0.25, 0.9, -maxZ - 2.2);
        bridge.castShadow = true;
        scene.add(bridge);
        const support = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.85, 0.22), flat(0x737e82));
        support.position.set(bridge.position.x + 1.25, 0.48, bridge.position.z);
        scene.add(support);
      }
    } else if (kind === "hangar") {
      const xs = p.map(v => v.x), zs = p.map(v => v.y);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
      const door = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.65, 0.04), darkGlass);
      door.position.set(cx, 0.48, -Math.max(...zs) - 0.025);
      scene.add(door);
    }
  }

  function groundLabel(label, x, z, size = 1.25, rotation = 0) {
    const canvas = document.createElement("canvas");
    canvas.width = 256; canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, 256, 128);
    ctx.fillStyle = "#f4f3e9";
    ctx.font = "bold 76px Arial";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(label).slice(0, 12), 128, 66);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size * 2, size), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    mesh.rotation.set(-Math.PI / 2, rotation, 0);
    mesh.position.set(x, 0.19, z);
    scene.add(mesh);
  }

  function pointInPolygon(point, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const a = polygon[i], b = polygon[j];
      if (((a.z > point.z) !== (b.z > point.z)) &&
          point.x < (b.x - a.x) * (point.z - a.z) / ((b.z - a.z) || 1e-9) + a.x) inside = !inside;
    }
    return inside;
  }

  function setAirfield(ways) {
    const treePoints = [];
    const woodedAreas = [];
    const holdingPositions = [];
    for (const feature of ways) {
      const { kind, points, tags = {} } = feature;
      if (!points || points.length < 1) continue;
      const p = points.map(Kp);
      const closed = p.length > 3 && Math.hypot(p[0].x - p.at(-1).x, p[0].z - p.at(-1).z) < 0.5;
      if ((kind === "runway" || kind === "taxiway") && closed) {
        const shape = new THREE.Shape(p.slice(0, -1).map(v => new THREE.Vector2(v.x, -v.z)));
        const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), mats[kind]);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = kind === "runway" ? 0.12 : 0.08;
        mesh.receiveShadow = true;
        scene.add(mesh);
        if (kind === "taxiway" && (tags.ref || tags.name)) {
          const center = p.slice(0, -1).reduce((acc, q) => ({ x: acc.x + q.x, z: acc.z + q.z }), { x: 0, z: 0 });
          groundLabel(tags.ref || tags.name, center.x / (p.length - 1), center.z / (p.length - 1), 0.85);
        }
      } else if (kind === "runway" || kind === "taxiway") {
        const width = kind === "runway" ? 4.6 : 1.8, y = kind === "runway" ? 0.12 : 0.08;
        for (let i = 1; i < p.length; i++) {
          const d = new THREE.Vector2(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z);
          const c = { x: (p[i].x + p[i - 1].x) / 2, z: (p[i].z + p[i - 1].z) / 2 };
          const m = new THREE.Mesh(new THREE.BoxGeometry(d.length(), 0.1, width), mats[kind]);
          m.position.set(c.x, y, c.z);
          m.rotation.y = -Math.atan2(d.y, d.x);
          m.receiveShadow = true;
          scene.add(m);
          if (kind === "taxiway") {
            const taxiAngle = -Math.atan2(d.y, d.x);
            const center = new THREE.Mesh(new THREE.BoxGeometry(d.length(), 0.025, 0.055), flat(0xf2d45c));
            center.position.set(c.x, y + 0.07, c.z);
            center.rotation.y = taxiAngle;
            scene.add(center);
            // Blue taxiway edge lights, sampled along mapped taxiway segments.
            const edgeCount = Math.max(1, Math.floor(d.length() / 0.8));
            for (let n = 0; n <= edgeCount; n++) {
              const t = n / edgeCount;
              for (const side of [-1, 1]) {
                const light = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.07, 0.065), flat(0x8cbcff, { emissive: 0x315fba, emissiveIntensity: 0.5 }));
                light.position.set(
                  p[i - 1].x + (p[i].x - p[i - 1].x) * t,
                  y + 0.13,
                  p[i - 1].z + (p[i].z - p[i - 1].z) * t
                );
                light.rotation.y = taxiAngle;
                light.translateZ(side * 0.98);
                scene.add(light);
              }
            }
          }
        }
        const label = tags.ref || tags.name;
        if (kind === "taxiway" && label) {
          const mid = p[Math.floor(p.length / 2)];
          groundLabel(label, mid.x, mid.z, 0.85);
        }
      } else if (kind === "apron" && p.length > 3) {
        const shape = new THREE.Shape(p.map(v => new THREE.Vector2(v.x, -v.z)));
        const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), mats.apron);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = 0.055;
        mesh.receiveShadow = true;
        scene.add(mesh);
      } else if (kind === "parking_position" || tags.aeroway === "parking_position") {
        const q = p[0];
        const stand = tags.ref || tags.local_ref || tags.name || "STAND";
        groundLabel(stand, q.x, q.z, 0.7);
        const standRing = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.36, 20), new THREE.MeshBasicMaterial({ color: 0xf2d45c, side: THREE.DoubleSide }));
        standRing.rotation.x = -Math.PI / 2;
        standRing.position.set(q.x, 0.17, q.z);
        scene.add(standRing);

        // Draw a lead-in and stop bar only when OSM supplies an explicit stand bearing.
        const bearingValue = tags.direction ?? tags.bearing ?? tags.orientation;
        const bearing = Number.parseFloat(String(bearingValue ?? "").replace(/[^0-9.+-]/g, ""));
        if (Number.isFinite(bearing) && bearingValue !== undefined && bearing >= 0 && bearing < 360) {
          const radians = bearing * Math.PI / 180;
          const dirX = Math.sin(radians), dirZ = -Math.cos(radians);
          const leadLength = 12 * K;
          const lead = new THREE.Mesh(new THREE.BoxGeometry(leadLength, 0.025, 0.12 * K), flat(0xf2d45c));
          lead.position.set(q.x - dirX * leadLength / 2, 0.185, q.z - dirZ * leadLength / 2);
          lead.rotation.y = -Math.atan2(dirZ, dirX);
          scene.add(lead);
          const stop = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.025, 0.16 * K), flat(0xf2d45c));
          stop.position.set(q.x, 0.19, q.z);
          stop.rotation.y = -Math.atan2(dirZ, dirX) + Math.PI / 2;
          scene.add(stop);
        }
      } else if (kind === "holding_position" || tags.aeroway === "holding_position") {
        holdingPositions.push({ point: p[0], tags });
      } else if (kind === "tree" && p.length) {
        treePoints.push(p[0]);
      } else if (["wood", "forest", "scrub"].includes(kind) && p.length > 3) {
        woodedAreas.push(p);
      } else if (["grass", "meadow", "park"].includes(kind) && p.length > 3) {
        const shape = new THREE.Shape(p.map(v => new THREE.Vector2(v.x, -v.z)));
        const lawn = new THREE.Mesh(new THREE.ShapeGeometry(shape), flat(0x718b69));
        lawn.rotation.x = -Math.PI / 2;
        lawn.position.y = -0.8;
        scene.add(lawn);
      } else if (["terminal", "hangar", "building"].includes(kind)) {
        const buildingKind = kind === "building" && /terminal|airport/i.test(tags.name || tags.building || "")
          ? "terminal" : kind;
        addBuilding(points, buildingKind);
      }
    }

    for (const hold of holdingPositions) {
      let nearest = null;
      let best = Infinity;
      for (const feature of ways) {
        if (feature.kind !== "taxiway" || !feature.points || feature.points.length < 2) continue;
        const line = feature.points.map(Kp);
        for (let i = 1; i < line.length; i++) {
          const ax = line[i - 1].x, az = line[i - 1].z;
          const bx = line[i].x, bz = line[i].z;
          const vx = bx - ax, vz = bz - az;
          const t = Math.max(0, Math.min(1, ((hold.point.x - ax) * vx + (hold.point.z - az) * vz) / (vx * vx + vz * vz || 1)));
          const ex = ax + t * vx, ez = az + t * vz;
          const dist = Math.hypot(hold.point.x - ex, hold.point.z - ez);
          if (dist < best) { best = dist; nearest = { angle: -Math.atan2(vz, vx), x: ex, z: ez }; }
        }
      }
      if (nearest && best < 2.5) {
        for (const offset of [-0.12, 0.12]) {
          // Span the mapped taxiway width; the paired bars are offset along the taxiway.
          const bar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.025, 0.16 * K), flat(0xf2d45c));
          bar.position.set(hold.point.x, 0.19, hold.point.z);
          bar.rotation.y = nearest.angle + Math.PI / 2;
          bar.translateZ(offset);
          scene.add(bar);
        }
        const label = hold.tags.ref || hold.tags.name || "HOLD";
        groundLabel(label, hold.point.x + 0.7, hold.point.z + 0.7, 0.48);
      }
    }

    for (const polygon of woodedAreas) {
      const xs = polygon.map(v => v.x), zs = polygon.map(v => v.z);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
      const area = Math.max(0, (maxX - minX) * (maxZ - minZ));
      const count = Math.min(180, Math.floor(area / 95));
      let seed = Math.abs(Math.round(minX * 13 + minZ * 7)) || 1;
      const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
      for (let i = 0; i < count; i++) {
        const q = { x: minX + random() * (maxX - minX), z: minZ + random() * (maxZ - minZ) };
        if (pointInPolygon(q, polygon)) treePoints.push(q);
      }
    }
    if (treePoints.length) {
      const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.1, 0.85, 5), flat(0x69513b), treePoints.length);
      const crown = new THREE.InstancedMesh(new THREE.ConeGeometry(0.48, 1.65, 6), flat(0x355d43), treePoints.length);
      const dummy = new THREE.Object3D();
      treePoints.forEach((q, i) => {
        const scale = 0.7 + (i % 5) * 0.11;
        dummy.position.set(q.x, 0.4 * scale, q.z); dummy.scale.setScalar(scale); dummy.updateMatrix(); trunk.setMatrixAt(i, dummy.matrix);
        dummy.position.set(q.x, 1.35 * scale, q.z); dummy.updateMatrix(); crown.setMatrixAt(i, dummy.matrix);
      });
      trunk.instanceMatrix.needsUpdate = true; crown.instanceMatrix.needsUpdate = true;
      trunk.castShadow = true; crown.castShadow = true;
      scene.add(trunk, crown);
    }

    groundLabel("13", threshold13.x + dx / runwayLength * 13, threshold13.z + dz / runwayLength * 13, 1.5, runwayAngle);
    groundLabel("31", threshold31.x - dx / runwayLength * 13, threshold31.z - dz / runwayLength * 13, 1.5, runwayAngle);
  }
  const planes = new Map();
  // Wing outline is drawn in plan view: X is wingspan, Y becomes aircraft Z after rotation.
  const wingShape = (span, chord, sweep) => {
    const s = new THREE.Shape();
    const tip = span / 2;
    s.moveTo(-0.34, -chord * 0.5);
    s.lineTo(-tip, -chord * 0.5 + sweep);
    s.lineTo(-tip, chord * 0.5 + sweep * 0.18);
    s.lineTo(-0.34, chord * 0.42);
    s.lineTo(0.34, chord * 0.42);
    s.lineTo(tip, chord * 0.5 + sweep * 0.18);
    s.lineTo(tip, -chord * 0.5 + sweep);
    s.lineTo(0.34, -chord * 0.5);
    s.closePath();
    return s;
  };

  function makePlane(a) {
    const g = new THREE.Group();
    const white = flat(0xf3f5f6), wingMat = flat(0xdfe5e9), dark = flat(0x29333b);
    const typeCode = String(a.type || "").toUpperCase();
    if (/^A321/.test(typeCode)) g.scale.set(1.04, 1, 1.16);
    else if (/^(ATR|AT[4-7])/.test(typeCode)) g.scale.set(0.88, 0.9, 0.82);
    else if (/^B738|^B737/.test(typeCode)) g.scale.set(1.02, 1, 1.04);
    const airline = a.airlineCode ?? "UNK";
    const bodyMat = white.clone();
    const tailMat = flat(a.airlineColor ?? 0x536575);
    const accentMat = flat(a.airlineAccent ?? 0xb8c2ca);
    const engineMat = flat(a.airlineColor ?? 0x536575);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 3.45, 5, 12), bodyMat);
    body.rotation.x = Math.PI / 2;
    body.castShadow = true;
    g.add(body);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.265, 0.72, 12), white);
    nose.rotation.x = -Math.PI / 2;
    nose.position.z = -2.02;
    nose.castShadow = true;
    g.add(nose);
    const tailCone = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.42, 12), white);
    tailCone.rotation.x = Math.PI / 2;
    tailCone.position.z = 1.94;
    g.add(tailCone);

    const wing = new THREE.Mesh(new THREE.ExtrudeGeometry(wingShape(4.7, 1.25, 0.62), { depth: 0.12, bevelEnabled: false }), wingMat);
    wing.rotation.x = Math.PI / 2;
    wing.position.y = -0.015;
    wing.castShadow = true;
    wing.receiveShadow = true;
    g.add(wing);
    const tailplaneShape = new THREE.Shape();
    tailplaneShape.moveTo(-0.16, -0.18);
    tailplaneShape.lineTo(-0.92, 0.12);
    tailplaneShape.lineTo(-0.92, 0.42);
    tailplaneShape.lineTo(-0.16, 0.28);
    tailplaneShape.lineTo(0.16, 0.28);
    tailplaneShape.lineTo(0.92, 0.42);
    tailplaneShape.lineTo(0.92, 0.12);
    tailplaneShape.lineTo(0.16, -0.18);
    tailplaneShape.closePath();
    const tailplane = new THREE.Mesh(new THREE.ExtrudeGeometry(tailplaneShape, { depth: 0.08, bevelEnabled: false }), wingMat);
    tailplane.rotation.x = Math.PI / 2;
    tailplane.position.set(0, 0.13, 1.55);
    g.add(tailplane);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 0.82), tailMat);
    fin.position.set(0, 0.54, 1.55);
    fin.castShadow = true;
    g.add(fin);
    const finAccent = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.22, 0.58), accentMat);
    finAccent.position.set(0, 0.94, 1.52);
    g.add(finAccent);

    // Airline/callsign identity on both fuselage sides; this is a livery cue, not a logo.
    const brandCanvas = document.createElement("canvas");
    brandCanvas.width = 512; brandCanvas.height = 128;
    const brandCtx = brandCanvas.getContext("2d");
    brandCtx.clearRect(0, 0, 512, 128);
    brandCtx.fillStyle = "#172431";
    brandCtx.font = "bold 76px Arial";
    brandCtx.textAlign = "center"; brandCtx.textBaseline = "middle";
    brandCtx.fillText(airline, 256, 66);
    const brandTexture = new THREE.CanvasTexture(brandCanvas);
    brandTexture.colorSpace = THREE.SRGBColorSpace;
    for (const side of [-1, 1]) {
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.22), new THREE.MeshBasicMaterial({ map: brandTexture, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
      decal.rotation.y = side * Math.PI / 2;
      decal.position.set(side * 0.275, 0.13, 0.22);
      g.add(decal);
    }

    // Twin under-wing turbofans with intake faces and nacelle lips.
    for (const side of [-1, 1]) {
      const x = side * 1.23;
      const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 1.02, 14), engineMat);
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(x, -0.12, 0.12);
      nacelle.castShadow = true;
      g.add(nacelle);
      const intake = new THREE.Mesh(new THREE.CircleGeometry(0.205, 16), dark);
      intake.rotation.y = Math.PI;
      intake.position.set(x, -0.12, -0.405);
      g.add(intake);
      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), flat(0x9ca8ad));
      hub.position.set(x, -0.12, -0.43);
      g.add(hub);
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.48), wingMat);
      pylon.position.set(x, -0.12, 0.15);
      g.add(pylon);
    }

    // Cockpit glazing and cabin windows.
    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.13, 0.2), dark);
    cockpit.position.set(0, 0.22, -1.65);
    g.add(cockpit);
    for (let i = 0; i < 13; i++) {
      for (const side of [-1, 1]) {
        const window = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), dark);
        window.scale.set(0.65, 0.65, 1);
        window.position.set(side * 0.255, 0.08, -1.25 + i * 0.19);
        g.add(window);
      }
    }

    // Main and nose landing gear with paired dark tyres.
    const wheelMat = flat(0x20262b);
    for (const x of [-0.52, 0.52]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.35, 6), dark);
      strut.position.set(x, -0.36, 0.82);
      g.add(strut);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 10), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, -0.53, 0.82);
      g.add(wheel);
    }
    const noseStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.28, 6), dark);
    noseStrut.position.set(0, -0.35, -1.35);
    g.add(noseStrut);
    const noseWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.08, 10), wheelMat);
    noseWheel.rotation.z = Math.PI / 2;
    noseWheel.position.set(0, -0.48, -1.35);
    g.add(noseWheel);

    // Small airline-colour stripe and tail finish.
    for (const side of [-1, 1]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.075, 2.9), accentMat);
      stripe.position.set(side * 0.265, 0.02, 0.15);
      g.add(stripe);
    }
    const rearBand = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.42), tailMat);
    rearBand.position.set(0, 0.02, 1.43);
    g.add(rearBand);

    // Aircraft exterior lighting: steady red/green navigation lamps, red anti-collision
    // beacons, white wingtip strobes, tail strobe and forward landing lights.
    const lamp = (color, intensity = 2.2, size = 0.075) => new THREE.Mesh(
      new THREE.SphereGeometry(size, 8, 6),
      new THREE.MeshBasicMaterial({ color, toneMapped: false })
    );
    const navRed = lamp(0xff1828, 2.5, 0.075);
    navRed.position.set(-2.38, 0.02, 0.12);
    const navGreen = lamp(0x19e879, 2.5, 0.075);
    navGreen.position.set(2.38, 0.02, 0.12);
    const beaconTop = lamp(0xff2020, 3.5, 0.09);
    beaconTop.position.set(0, 0.34, 0.15);
    const beaconBottom = lamp(0xff2020, 3.5, 0.085);
    beaconBottom.position.set(0, -0.27, 0.15);
    const strobeLeft = lamp(0xffffff, 3.8, 0.085);
    strobeLeft.position.set(-2.38, 0.03, 0.12);
    const strobeRight = lamp(0xffffff, 3.8, 0.085);
    strobeRight.position.set(2.38, 0.03, 0.12);
    const tailStrobe = lamp(0xffffff, 3.5, 0.07);
    tailStrobe.position.set(0, 0.18, 1.98);
    const landingLeft = lamp(0xffffff, 2.8, 0.065);
    landingLeft.position.set(-0.72, 0.02, -0.48);
    const landingRight = lamp(0xffffff, 2.8, 0.065);
    landingRight.position.set(0.72, 0.02, -0.48);
    g.add(navRed, navGreen, beaconTop, beaconBottom, strobeLeft, strobeRight, tailStrobe, landingLeft, landingRight);
    g.userData.aircraftLights = { beaconTop, beaconBottom, strobeLeft, strobeRight, tailStrobe };
    g.userData.livery = airline;
    scene.add(g);
    return g;
  }

  function setAircraft(list) {
    const keep = new Set(list.map(a => a.key));
    for (const [key, g] of planes) {
      if (!keep.has(key)) { scene.remove(g); planes.delete(key); }
    }
    for (const a of list) {
      let g = planes.get(a.key);
      if (!g) { g = makePlane(a); planes.set(a.key, g); }
      // Compress only vertical scale so aircraft at normal cruise levels remain in the
      // airport camera's view while horizontal map distances retain their true scale.
      g.position.set(a.x * K, Math.max(0, a.y * 0.018) + 0.65, a.z * K);
      g.rotation.y = -a.heading;
      const lights = g.userData.aircraftLights;
      if (lights) {
        const phase = Date.now() % 1000;
        const beaconOn = phase < 180 || (phase > 500 && phase < 680);
        const strobeOn = phase < 100 || (phase > 500 && phase < 600);
        lights.beaconTop.visible = beaconOn;
        lights.beaconBottom.visible = beaconOn;
        lights.strobeLeft.visible = strobeOn;
        lights.strobeRight.visible = strobeOn;
        lights.tailStrobe.visible = strobeOn;
      }
    }
  }

  const resize = () => {
    const width = Math.max(container.clientWidth, 1), height = Math.max(container.clientHeight, 1);
    const viewHeight = 280;
    const aspect = width / height;
    camera.left = -viewHeight * aspect / 2;
    camera.right = viewHeight * aspect / 2;
    camera.top = viewHeight / 2;
    camera.bottom = -viewHeight / 2;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  camera.zoom = 1.25;
  camera.updateProjectionMatrix();
  resize();

  let frame = 0;
  const animate = () => {
    frame = requestAnimationFrame(animate);
    onFrame(Date.now());
    controls.update();
    renderer.render(scene, camera);
  };
  animate();

  return {
    setAirfield,
    setAircraft,
    reset() {
      camera.position.set(0, 430, 430);
      camera.zoom = 1.25;
      camera.updateProjectionMatrix();
      controls.target.set(0, 0, 0);
      controls.update();
    },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      renderer.dispose();
      container.removeChild(renderer.domElement);
    }
  };
}
