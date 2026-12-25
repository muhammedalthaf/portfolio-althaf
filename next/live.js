// Live 3D: the Blender models rendered in the browser with Three.js. One shared renderer draws into each model's
// own canvas, so any number of them costs a single WebGL context.
import * as THREE from './vendor/three.min.js?v=3';

const SIZE = matchMedia('(max-width:760px)').matches ? 560 : 800;
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setSize(SIZE, SIZE, false);
renderer.toneMapping = THREE.NeutralToneMapping;
const environment = new THREE.PMREMGenerator(renderer).fromScene(new THREE.RoomEnvironment(), 0.04).texture;
const loader = new THREE.GLTFLoader(), files = new Map(), views = new Set();
const pointer = { x: -1, y: -1 };
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { pointer.x = e.clientX; pointer.y = e.clientY; } }, { passive: true });

// the same camera and coloured lights as the Blender renders
const stages = {
  model: { fov: 26.99, from: [0, 3.4, 13.2], at: [0, 0, 0] },
  desk: { fov: 28.84, from: [0, 7.2, 15], at: [0, -0.45, 0] },
};

function light(scene) {
  scene.environment = environment;
  scene.environmentIntensity = 0.55;
  for (const [color, power, ...at] of [[0xffffff, 1.6, -5, 6, 6], [0x2a9dff, 2.4, 6, 1, 3], [0x9a4dff, 2.8, -5, 2, -3], [0xc4cbff, 1.6, 2, 5, -5]]) {
    const l = new THREE.DirectionalLight(color, power);
    l.position.set(...at);
    scene.add(l);
  }
}

// What moves inside a model. Nodes are named in the Blender scripts; small glowing dots blink like status lights.
function animate(root) {
  const parts = [], lights = [];
  root.traverse((o) => {
    const kind = /^a_([a-z]+)_/.exec(o.name)?.[1];
    if (kind) parts.push({ o, kind, at: o.position.clone(), phase: parts.length * 1.7 });
    if (!o.isMesh) return;
    let m = o.material;
    if (m.name.startsWith('glass')) {
      o.material = new THREE.MeshPhysicalMaterial({ color: m.color, roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.3, depthWrite: false });
      return;
    }
    if (m.emissive.getHex() && m.emissiveIntensity > 1) m.emissiveIntensity = 0.95;
    o.geometry.computeBoundingSphere();
    if (/^(cyan|green|pink)/.test(m.name) && o.geometry.boundingSphere.radius < 0.09) {
      o.material = m.clone();
      lights.push({ m: o.material, phase: lights.length * 2.3, speed: 2 + (lights.length % 5) });
    }
  });
  return (t) => {
    for (const { o, kind, at, phase } of parts) {
      if (kind === 'bob') o.position.y = at.y + Math.sin(t * 1.6 + phase) * 0.08;
      else if (kind === 'float') o.position.y = at.y + Math.sin(t * 1.1 + phase) * 0.12;
      else if (kind === 'grow') o.scale.y = 1 + Math.sin(t * 2.2 + phase) * 0.3;
      else if (kind === 'spin') o.rotation.z = t * 0.8;
      else if (kind === 'unspin') o.rotation.z = -t * 1.2;
      else if (kind === 'turn') o.rotation.y = t * 0.3;
      else if (kind === 'sway') o.rotation.z = Math.sin(t * 1.3) * 0.06;
      else if (kind === 'steam') {
        const k = (t * 0.35 + phase / 5) % 1;
        o.position.y = at.y + k * 0.45;
        o.scale.setScalar(Math.sin(k * Math.PI) * 1.3 + 0.01);
      }
    }
    for (const { m, phase, speed } of lights) m.emissiveIntensity = 0.25 + Math.max(0, Math.sin(t * speed + phase)) * 1.2;
  };
}

let raf = 0, last = 0;
function frame(now) {
  raf = views.size ? requestAnimationFrame(frame) : 0;
  const dt = Math.min(0.05, (now - last) / 1000), t = now / 1000;
  last = now;
  for (const v of views) {
    const c = v.canvas;
    if (c.checkVisibility && !c.checkVisibility({ opacityProperty: true, visibilityProperty: true })) { v.since = 0; continue; }
    v.since ||= now; // arriving: spin in and grow to size
    const arrive = 1 - (1 - Math.min(1, (now - v.since) / 1500)) ** 3;
    const box = c.getBoundingClientRect();
    let lean = 0, nod = 0;
    if (pointer.x >= 0) {
      lean = Math.max(-1, Math.min(1, (pointer.x - box.left - box.width / 2) / (innerWidth / 2)));
      nod = Math.max(-1, Math.min(1, (pointer.y - box.top - box.height / 2) / (innerHeight / 2)));
    }
    if (!v.held) {
      v.spin += v.push * dt;
      v.push *= 0.94;
      if (Math.abs(v.push) < 0.4) v.spin += (Math.round(v.spin / (Math.PI * 2)) * Math.PI * 2 - v.spin) * dt * 0.9; // drift back to face front
    }
    const sway = Math.sin((t / v.period + v.phase) * Math.PI * 2) * 0.5;
    v.lean += (lean * 0.45 - v.lean) * dt * 5;
    v.nod += (nod * 0.18 - v.nod) * dt * 5;
    v.pivot.rotation.set(v.nod, sway + v.spin + v.lean - (1 - arrive) * Math.PI * 2, 0);
    v.pivot.scale.setScalar(0.6 + arrive * 0.4);
    v.move(t);
    renderer.render(v.scene, v.camera);
    v.ctx.clearRect(0, 0, SIZE, SIZE);
    v.ctx.drawImage(renderer.domElement, 0, 0);
  }
}

// Replaces a still render with the live model. Rejects if the model cannot be loaded, so the caller can fall back.
export async function live(img, src, { period = 6, phase = 0, drag = false } = {}) {
  if (!files.has(src)) files.set(src, loader.loadAsync(src));
  const gltf = await files.get(src);
  const model = gltf.scene.clone(true), stage = stages[src.includes('desk') ? 'desk' : 'model'];
  model.traverse((o) => { if (o.isMesh) o.material = o.material.clone(); });
  const scene = new THREE.Scene(), pivot = new THREE.Group();
  light(scene);
  pivot.add(model);
  scene.add(pivot);
  const camera = new THREE.PerspectiveCamera(stage.fov, 1, 0.1, 60);
  camera.position.set(...stage.from);
  camera.lookAt(...stage.at);

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  canvas.className = img.className;
  canvas.dataset.live = src;
  canvas.setAttribute('aria-hidden', 'true');
  img.replaceWith(canvas);
  const view = { canvas, ctx: canvas.getContext('2d'), scene, camera, pivot, move: animate(model), period, phase, spin: 0, push: 0, lean: 0, nod: 0, held: null, since: 0 };

  if (drag) {
    canvas.addEventListener('pointerdown', (e) => { view.held = { x: e.clientX, at: performance.now() }; view.push = 0; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!view.held) return;
      const turned = ((e.clientX - view.held.x) / canvas.clientWidth) * Math.PI * 1.6, now = performance.now();
      view.spin += turned;
      view.push = turned / Math.max(0.016, (now - view.held.at) / 1000); // a flick keeps it spinning
      view.held = { x: e.clientX, at: now };
    });
    const release = () => { view.held = null; view.push = Math.max(-9, Math.min(9, view.push)); };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
  }
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) views.add(view); else views.delete(view);
    if (views.size && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }).observe(canvas);
  return canvas;
}
