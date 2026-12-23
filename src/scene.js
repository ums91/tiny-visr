import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { toLocal } from "./airfield.js";

export function createAirportScene(container, onFrame) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9db8c9);
  scene.fog = new THREE.Fog(0x9db8c9, 260, 720);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 1200);
  camera.position.set(190, 165, 215);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.minDistance = 45;
  controls.maxDistance = 520;

  scene.add(new THREE.HemisphereLight(0xdcecff, 0x59634f, 2.1));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
  sun.position.set(-120, 190, 100);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 700),
    new THREE.MeshStandardMaterial({ color: 0x71866d, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.2;
  ground.receiveShadow = true;
  scene.add(ground);

  const flat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide });
  const mats = { runway: flat(0x343b42), taxiway: flat(0xb1a88d), apron: flat(0x969b9b), terminal: flat(0xd8d5ca), hangar: flat(0x8d9aa5), building: flat(0xc7bfae) };
  const K = 0.1; // 1 scene unit = 10 m

  // Published AAI runway reference: always render this even when Overpass fails.
  const threshold13 = toLocal(33.9991667, 74.76);
  const threshold31 = toLocal(33.9752778, 74.7875);
  const dx = threshold31.x - threshold13.x, dz = threshold31.z - threshold13.z;
  const runwayLength = Math.hypot(dx, dz) * K;
  const runwayCenter = { x: (threshold13.x + threshold31.x) * K / 2, z: (threshold13.z + threshold31.z) * K / 2 };
  const runway = new THREE.Mesh(new THREE.BoxGeometry(runwayLength, 0.16, 4.6), flat(0x343b42));
  runway.position.set(runwayCenter.x, 0.02, runwayCenter.z);
  runway.rotation.y = -Math.atan2(dz, dx);
  runway.receiveShadow = true;
  scene.add(runway);
  const runwayMarking = new THREE.MeshStandardMaterial({ color: 0xe8e8df, roughness: 0.8 });
  for (let along = -runwayLength / 2 + 9; along < runwayLength / 2 - 7; along += 5) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.025, 0.12), runwayMarking);
    dash.position.set(runwayCenter.x, 0.115, runwayCenter.z); dash.rotation.y = runway.rotation.y; dash.translateX(along); scene.add(dash);
  }
  for (const end of [-1, 1]) for (let stripe = -1.65; stripe <= 1.65; stripe += 0.55) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.03, 0.22), runwayMarking);
    bar.position.set(runwayCenter.x, 0.12, runwayCenter.z); bar.rotation.y = runway.rotation.y;
    bar.translateX(end * (runwayLength / 2 - 5)); bar.translateZ(stripe); scene.add(bar);
  }
  // Draw real OSM ways: lines become strips, areas become flat or extruded shapes.
  function setAirfield(ways) {
    for (const { kind, points } of ways) {
      const mat = mats[kind];
      if (!mat || points.length < 2) continue;
      const p = points.map(q => new THREE.Vector2(q.x * K, q.z * K));
      const closed = p.length > 3 && p[0].distanceTo(p[p.length - 1]) < 0.5;
      if ((kind === "runway" || kind === "taxiway") && closed) {
        // OSM commonly stores runway/taxiway surfaces as closed area ways.
        // Fill the mapped footprint rather than drawing thick bars along its outline.
        const shape = new THREE.Shape(p.slice(0, -1).map(v => new THREE.Vector2(v.x, -v.y)));
        const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = kind === "runway" ? 0.12 : 0.08;
        scene.add(mesh);
      } else if (kind === "runway" || kind === "taxiway") {
        // Open OSM ways are treated as centreline candidates with conservative widths.
        const width = kind === "runway" ? 4.6 : 1.8, y = kind === "runway" ? 0.12 : 0.08;
        for (let i = 1; i < p.length; i++) {
          const d = p[i].clone().sub(p[i - 1]), c = p[i].clone().add(p[i - 1]).multiplyScalar(0.5);
          const m = new THREE.Mesh(new THREE.BoxGeometry(d.length(), 0.1, width), mat);
          m.position.set(c.x, y, c.y);
          m.rotation.y = -Math.atan2(d.y, d.x);
          scene.add(m);
        }
      } else if (p.length > 3) {
        const shape = new THREE.Shape(p.map(v => new THREE.Vector2(v.x, -v.y)));
        const h = kind === "apron" ? 0.04 : kind === "terminal" ? 1.4 : 0.6;
        const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }), mat);
        m.rotation.x = -Math.PI / 2;
        scene.add(m);
      }
    }
  }

  const planes = new Map();
  const colors = { observed: 0x77d7ff, predicted: 0xffc878, simulated: 0xb8a2ff };
  function makePlane() {
    const mat = flat(0xffffff), g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 3, 4, 10), mat);
    body.rotation.x = Math.PI / 2;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 0.7), mat);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.4), mat);
    tail.position.z = 1.5;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.5), mat);
    fin.position.set(0, 0.5, 1.5);
    g.add(body, wing, tail, fin);
    g.userData.mat = mat;
    scene.add(g);
    return g;
  }
  // list: [{ key, x, y, z, heading, state }] in metres, heading clockwise from north
  function setAircraft(list) {
    const keep = new Set(list.map(a => a.key));
    for (const [key, g] of planes) if (!keep.has(key)) { scene.remove(g); planes.delete(key); }
    for (const a of list) {
      const g = planes.get(a.key) ?? makePlane();
      planes.set(a.key, g);
      g.position.set(a.x * K, a.y * K + 0.6, a.z * K);
      g.rotation.y = -a.heading;
      g.userData.mat.color.setHex(colors[a.state]);
    }
  }

  const resize = () => {
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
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
      camera.position.set(190, 165, 215);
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