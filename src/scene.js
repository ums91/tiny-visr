import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export function createAirportScene(container, traffic) {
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

  // Deliberately schematic layout. Replace with validated VISR geometry in the next phase.
  const runway = new THREE.Mesh(
    new THREE.BoxGeometry(310, 0.8, 25),
    new THREE.MeshStandardMaterial({ color: 0x343b42, roughness: 0.92 })
  );
  runway.position.set(0, 0, -5);
  runway.receiveShadow = true;
  scene.add(runway);

  const runwayMarkings = new THREE.Group();
  const markingMaterial = new THREE.MeshBasicMaterial({ color: 0xe7e9e5 });
  for (let x = -135; x <= 135; x += 18) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(8, 0.12, 0.45), markingMaterial);
    dash.position.set(x, 0.48, -5);
    runwayMarkings.add(dash);
  }
  scene.add(runwayMarkings);

  const taxiwayMaterial = new THREE.MeshStandardMaterial({ color: 0xb1a88d, roughness: 1 });
  const taxiway = new THREE.Mesh(new THREE.BoxGeometry(260, 0.45, 12), taxiwayMaterial);
  taxiway.position.set(0, -0.1, 35);
  scene.add(taxiway);

  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(115, 0.55, 72),
    new THREE.MeshStandardMaterial({ color: 0x969b9b, roughness: 0.94 })
  );
  apron.position.set(65, -0.05, 88);
  scene.add(apron);

  const terminal = new THREE.Group();
  const terminalBody = new THREE.Mesh(
    new THREE.BoxGeometry(78, 11, 18),
    new THREE.MeshStandardMaterial({ color: 0xd8d5ca, roughness: 0.8 })
  );
  terminalBody.position.set(65, 5.5, 139);
  terminalBody.castShadow = true;
  terminal.add(terminalBody);
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(68, 4.5, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x5e8793, metalness: 0.25, roughness: 0.25 })
  );
  glass.position.set(65, 5.1, 129.7);
  terminal.add(glass);
  scene.add(terminal);

  const aircraftMeshes = traffic.map((aircraft, index) => {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: aircraft.color, metalness: 0.16, roughness: 0.38 });
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 17, 12), bodyMat);
    fuselage.rotation.z = Math.PI / 2;
    group.add(fuselage);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.28, 13), new THREE.MeshStandardMaterial({ color: 0xdce4e8, roughness: 0.5 }));
    group.add(wing);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.25, 4), bodyMat);
    tail.position.set(-6.7, 0.9, 0);
    group.add(tail);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.3, 0.3), bodyMat);
    fin.position.set(-7.1, 1.8, 0);
    group.add(fin);
    group.position.y = 2.2;
    group.scale.setScalar(index === 2 ? 0.72 : 0.9);
    group.traverse((node) => { if (node.isMesh) node.castShadow = true; });
    scene.add(group);
    return group;
  });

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

  const clock = new THREE.Clock();
  let frame = 0;
  const animate = () => {
    frame = requestAnimationFrame(animate);
    const time = clock.getElapsedTime();
    aircraftMeshes.forEach((mesh, index) => {
      const track = traffic[index];
      if (index === 0) {
        mesh.position.set(-92 + ((time * 4.2) % 180), 2.2, -5);
        mesh.rotation.y = 0;
      } else if (index === 1) {
        mesh.position.set(45 + Math.sin(time * 0.18) * 42, 2.2, 86 + Math.cos(time * 0.18) * 15);
        mesh.rotation.y = -time * 0.18;
      } else {
        mesh.position.set(-30 + Math.sin(time * 0.16) * 45, 2.2, 37);
        mesh.rotation.y = Math.PI / 2;
      }
      mesh.userData.phase = track.phase;
    });
    controls.update();
    renderer.render(scene, camera);
  };
  animate();

  return {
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
