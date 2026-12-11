import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;

// The company's logo, used on the laptop screen.
const logoImg = new Image();
const logoReady = new Promise((resolve) => {
  logoImg.onload = resolve;
  logoImg.onerror = resolve;
});
logoImg.src = 'logo.png';

// Data section: a laptop that opens and then comes apart as you scroll through it.
const stage = document.querySelector('.explode');
const wrap = document.querySelector('.scene');
const canvas = document.getElementById('scene');
const labels = [...document.querySelectorAll('.part-label')];

let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
} catch {
  root.classList.add('no-webgl');
}
if (renderer) build();

function build() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xcfcfc8, 0.35));
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(4, 9, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
  key.shadow.radius = 10;
  key.shadow.bias = -0.0004;
  scene.add(key);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.14 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.3;
  ground.receiveShadow = true;
  scene.add(ground);

  const mat = (color, roughness = 0.5, metalness = 0.05) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const ALU = mat(0xc6c9ce, 0.32, 0.6);
  const SATIN = mat(0xb4b8be, 0.25, 0.55);
  const BLACK = mat(0x111215, 0.55, 0.1);
  const KEY = mat(0x0d0e10, 0.65, 0.05);
  const PCB = mat(0x1d3b2c, 0.6, 0.1);
  const RAMPCB = mat(0x1f4a33, 0.6, 0.1);
  const COPPER = mat(0xb8763f, 0.35, 0.8);

  const block = (w, h, d, material, radius = 0.03) => {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 5, Math.min(radius, h / 2 - 0.001)), material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  const group = (...children) => { const g = new THREE.Group(); children.forEach((c) => g.add(c)); return g; };
  const at = (obj, x, y, z) => { obj.position.set(x, y, z); return obj; };

  const laptop = new THREE.Group();
  scene.add(laptop);

  // Body tall enough to hide the parts inside until it comes apart.
  const bottom = group(at(block(3.1, 0.2, 2.15, ALU, 0.06), 0, 0.1, 0));
  const battery = group(
    at(block(2.2, 0.07, 0.6, mat(0x26272b, 0.5, 0.15), 0.02), 0, 0.12, 0.6),
    at(block(0.7, 0.072, 0.3, mat(0xd9d9d4, 0.6), 0.01), -0.6, 0.12, 0.6),
  );
  const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 40), BLACK);
  fan.castShadow = true;
  const board = group(
    at(block(2.6, 0.035, 1.1, PCB, 0.01), 0, 0.11, -0.38),
    at(block(0.4, 0.04, 0.4, BLACK, 0.01), 0.05, 0.145, -0.4),
    at(block(0.28, 0.046, 0.28, SATIN, 0.008), 0.05, 0.15, -0.4),
    at(block(0.85, 0.022, 0.08, COPPER, 0.01), 0.5, 0.16, -0.5),
    at(fan, 1.0, 0.15, -0.62),
  );

  const ramStick = () => {
    const stick = group(block(0.72, 0.022, 0.22, RAMPCB, 0.008));
    for (let i = 0; i < 4; i++) stick.add(at(block(0.12, 0.03, 0.14, BLACK, 0.006), -0.24 + i * 0.16, 0.012, 0));
    return stick;
  };
  const ram1 = ramStick();
  const ram2 = ramStick();
  ram1.position.set(-0.75, 0.15, -0.24);
  ram2.position.set(-0.75, 0.15, -0.56);

  const ssd = group(
    block(0.8, 0.022, 0.22, mat(0x151619, 0.5, 0.2), 0.008),
    at(block(0.48, 0.024, 0.16, mat(0xe6e6e1, 0.7), 0.004), 0.08, 0.002, 0),
  );
  ssd.position.set(0.55, 0.15, -0.2);

  const keys = new THREE.InstancedMesh(new RoundedBoxGeometry(0.15, 0.022, 0.15, 2, 0.01), KEY, 14 * 5);
  const m4 = new THREE.Matrix4();
  for (let r = 0, i = 0; r < 5; r++) {
    for (let c = 0; c < 14; c++, i++) {
      m4.makeTranslation(-1.17 + c * 0.18, 0.028, -0.66 + r * 0.18);
      keys.setMatrixAt(i, m4);
    }
  }
  keys.castShadow = true;
  const deck = group(
    block(3.1, 0.04, 2.15, ALU, 0.02),
    at(block(2.62, 0.012, 0.97, mat(0x1a1b1e, 0.7), 0.004), 0, 0.016, -0.3),
    keys,
    at(block(1.15, 0.008, 0.66, SATIN, 0.004), 0, 0.019, 0.62),
  );
  deck.position.y = 0.22;

  // Lid hinges at the back edge; bezel and screen sit on its underside.
  const face = (w, h, material, y, z = 1.075) => {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    plane.rotation.x = Math.PI / 2;
    plane.position.set(0, y, z);
    return plane;
  };
  const screenTex = makeScreen();
  const screen = face(2.86, 1.82, new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }), -0.003, 1.11);
  const hinge = group(
    at(block(3.1, 0.035, 2.15, ALU, 0.017), 0, 0.0175, 1.075),
    face(3.04, 2.09, mat(0x09090b, 0.3, 0.2), -0.002),
    screen,
  );
  hinge.position.set(0, 0.24, -1.075);
  const hingeBar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.5, 24), mat(0x2a2b2f, 0.4, 0.4));
  hingeBar.rotation.z = Math.PI / 2;
  hingeBar.position.set(0, 0.24, -1.06);
  const lid = group(hinge, hingeBar);

  const parts = [
    { obj: bottom, off: [0, -1.05, 0], spin: [0, 0, 0] },
    { obj: battery, off: [0, -0.5, 0.4], spin: [0, 0, 0] },
    { obj: board, off: [0, 0.05, 0], spin: [0, 0, 0] },
    { obj: ram1, off: [-0.6, 0.75, 0.25], spin: [0.9, 0.15, 0.2] },
    { obj: ram2, off: [-0.8, 0.98, -0.05], spin: [0.8, -0.2, -0.15] },
    { obj: ssd, off: [0.9, 0.85, 0.2], spin: [0.9, 0.4, 0] },
    { obj: deck, off: [0, 1.4, 0.15], spin: [0, 0, 0] },
    { obj: lid, off: [0, 1.95, -0.35], spin: [0, 0, 0] },
  ];
  parts.forEach((p) => {
    p.base = p.obj.position.clone();
    p.baseRot = p.obj.rotation.clone();
    laptop.add(p.obj);
  });

  const anchors = { ssd, ram: ram2, battery };
  const tmp = new THREE.Vector3();

  let width = 1, height = 1, running = false, frame = 0;
  let eased = 0, opened = 0, mx = 0, tx = 0;
  const start = performance.now();
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

  function resize() {
    const rect = wrap.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function progress() {
    const rect = stage.getBoundingClientRect();
    const span = rect.height - window.innerHeight;
    // Starts a little before the section pins, so the lid is already lifting as it arrives.
    return span > 0 ? clamp((-rect.top + window.innerHeight * 0.35) / (span + window.innerHeight * 0.35)) : 0;
  }

  function render(now) {
    const t = (now - start) / 1000;
    const p = reduce ? 0.25 : progress();
    opened += (smooth(0.0, 0.3, p) - opened) * 0.12;
    eased += (smooth(0.38, 0.88, p) - eased) * 0.1;
    mx += (tx - mx) * 0.05;
    const e = eased;

    hinge.rotation.x = -1.9 * opened;
    parts.forEach((part) => {
      part.obj.position.set(part.base.x + part.off[0] * e, part.base.y + part.off[1] * e, part.base.z + part.off[2] * e);
      part.obj.rotation.set(part.baseRot.x + part.spin[0] * e, part.baseRot.y + part.spin[1] * e, part.baseRot.z + part.spin[2] * e);
    });

    const drift = reduce ? 0 : Math.sin(t * 0.3) * 0.12;
    laptop.rotation.y = -0.6 + drift + mx * 0.2 + e * 0.3;

    const far = camera.aspect < 1 ? 1.5 : 1;
    camera.position.set(0, 3.2 + e * 1.3, (8.8 + e * 2.8) * far);
    camera.lookAt(0, 0.35 + e * 0.7, 0);
    renderer.render(scene, camera);

    const show = smooth(0.6, 0.92, e);
    labels.forEach((label) => {
      const anchor = anchors[label.dataset.part];
      if (!anchor) return;
      anchor.getWorldPosition(tmp).project(camera);
      const x = (tmp.x * 0.5 + 0.5) * width;
      const y = (-tmp.y * 0.5 + 0.5) * height;
      const flip = label.dataset.side === 'left' || x + label.offsetWidth + 28 > width;
      label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)${flip ? ' translateX(-100%)' : ''}`;
      label.style.opacity = show.toFixed(3);
      // Near the right edge a label points left instead, so it stays on screen.
      label.classList.toggle('flip', flip);
    });
  }

  function loop(now) {
    render(now);
    frame = requestAnimationFrame(loop);
  }

  resize();
  new ResizeObserver(() => { resize(); if (!running) render(performance.now()); }).observe(wrap);
  logoReady.then(() => { drawScreen(screenTex.image); screenTex.needsUpdate = true; if (!running) render(performance.now()); });

  if (reduce) {
    render(performance.now());
    return;
  }

  window.addEventListener('pointermove', (event) => {
    tx = (event.clientX / window.innerWidth) * 2 - 1;
  }, { passive: true });

  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !running) {
      running = true;
      frame = requestAnimationFrame(loop);
    } else if (!entry.isIntersecting && running) {
      running = false;
      cancelAnimationFrame(frame);
    }
  }, { rootMargin: '200px 0px' }).observe(stage);
}

function drawScreen(c) {
  const g = c.getContext('2d');
  const w = c.width, h = c.height;
  const bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#0c0d10');
  bg.addColorStop(1, '#1b1d22');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  const glow = g.createRadialGradient(w * 0.78, h * 0.15, 10, w * 0.78, h * 0.15, w * 0.6);
  glow.addColorStop(0, 'rgba(139,92,246,.38)');
  glow.addColorStop(1, 'rgba(139,92,246,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  const cool = g.createRadialGradient(w * 0.15, h * 0.95, 10, w * 0.15, h * 0.95, w * 0.55);
  cool.addColorStop(0, 'rgba(59,130,246,.3)');
  cool.addColorStop(1, 'rgba(59,130,246,0)');
  g.fillStyle = cool;
  g.fillRect(0, 0, w, h);

  // The company's logo, drawn white on the dark screen.
  if (logoImg.complete && logoImg.naturalWidth) {
    const lw = w * 0.34;
    const lh = lw * (logoImg.naturalHeight / logoImg.naturalWidth);
    const tint = document.createElement('canvas');
    tint.width = Math.round(lw);
    tint.height = Math.round(lh);
    const t = tint.getContext('2d');
    t.drawImage(logoImg, 0, 0, tint.width, tint.height);
    t.globalCompositeOperation = 'source-in';
    t.fillStyle = '#ffffff';
    t.fillRect(0, 0, tint.width, tint.height);
    g.drawImage(tint, (w - tint.width) / 2, (h - tint.height) / 2);
  }
}

function makeScreen() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 652;
  drawScreen(c);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
