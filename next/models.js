import * as THREE from './vendor/three.min.js?v=3';

// Models are built in code from simple shapes, so there are no model files to download or license.
const canvas = document.getElementById('model');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
camera.position.set(0, 1.6, 9);
camera.lookAt(0, 0, 0);
scene.add(new THREE.HemisphereLight(0xaab4ff, 0x141028, 2));
for (const [color, power, x, y, z] of [[0xffffff, 2.2, 4, 6, 5], [0x35d6ff, 60, -4, 1, 2], [0xa04dff, 60, 4, -1, -2]]) {
  const light = color === 0xffffff ? new THREE.DirectionalLight(color, power) : new THREE.PointLight(color, power);
  light.position.set(x, y, z);
  scene.add(light);
}

const mat = (color, glow = 0) => new THREE.MeshStandardMaterial({ color, metalness: 0.55, roughness: 0.35, emissive: color, emissiveIntensity: glow });
const dark = mat(0x23243d), metal = mat(0x8b90b8), cyan = mat(0x35d6ff, 0.9), violet = mat(0x7c5cff, 0.6), green = mat(0x3dffa8, 1);
const add = (parent, geo, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ball = (r) => new THREE.SphereGeometry(r, 32, 16);
const spinners = []; // parts with their own motion

function laptop() {
  const g = new THREE.Group();
  add(g, box(3.6, 0.18, 2.4), metal, 0, -1, 0);
  add(g, box(3.1, 0.03, 1.2), dark, 0, -0.9, -0.3);
  add(g, box(1, 0.03, 0.55), dark, 0, -0.9, 0.75);
  const lid = new THREE.Group();
  lid.position.set(0, -0.9, -1.15);
  lid.rotation.x = -0.22;
  g.add(lid);
  add(lid, box(3.6, 2.3, 0.12), metal, 0, 1.15, 0);
  add(lid, box(3.35, 2.05, 0.02), dark, 0, 1.15, 0.07);
  [[1.5, cyan], [2.2, violet], [1.8, metal], [1.1, green], [2.4, cyan], [1.4, violet]].forEach(([w, m], i) =>
    add(lid, box(w, 0.11, 0.02), m, -1.45 + w / 2 + (i % 3) * 0.15, 1.9 - i * 0.3, 0.09));
  return g;
}

function network() {
  const g = new THREE.Group();
  add(g, new THREE.IcosahedronGeometry(0.85, 0), violet);
  const cage = add(g, new THREE.IcosahedronGeometry(1.25, 1), new THREE.MeshBasicMaterial({ color: 0x35d6ff, wireframe: true }));
  spinners.push((t) => cage.rotation.set(t * 0.4, -t * 0.3, 0));
  const points = [];
  for (let i = 0; i < 22; i++) { // evenly spread nodes around the core
    const y = 1 - (i / 21) * 2, r = Math.sqrt(1 - y * y), a = i * 2.4;
    const p = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(2.2);
    add(g, ball(0.11), i % 3 ? cyan : green, p.x, p.y, p.z);
    points.push(new THREE.Vector3(), p);
  }
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: 0x6a5cff })));
  return g;
}

function servers() {
  const g = new THREE.Group();
  const lamps = [];
  for (let i = 0; i < 5; i++) {
    const y = -1.5 + i * 0.72;
    add(g, box(2.8, 0.6, 1.8), dark, 0, y, 0);
    add(g, box(2.82, 0.04, 1.82), violet, 0, y + 0.3, 0);
    for (let j = 0; j < 3; j++) lamps.push(add(g, ball(0.07), j ? cyan : green, -1.1 + j * 0.25, y, 0.92));
    for (let j = 0; j < 6; j++) add(g, box(0.07, 0.34, 0.03), metal, 0.3 + j * 0.17, y, 0.91);
  }
  spinners.push((t) => lamps.forEach((l, i) => l.scale.setScalar(0.7 + 0.5 * Math.abs(Math.sin(t * 2 + i * 1.7)))));
  return g;
}

function cloud() {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xc9d2ff, roughness: 0.9, emissive: 0x3b3f7a, emissiveIntensity: 0.35 });
  [[-1.2, 0.5, 0.75], [-0.3, 0.9, 1.1], [0.8, 0.7, 0.95], [1.55, 0.4, 0.65], [0.1, 0.35, 1]].forEach(([x, y, r]) =>
    add(g, ball(r), white, x, y, 0));
  [-1.4, 0, 1.4].forEach((x, i) => {
    add(g, box(0.7, 0.7, 0.7), i === 1 ? cyan : violet, x, -1.5, 0);
    add(g, box(0.04, 0.9, 0.04), metal, x, -0.75, 0);
    const packet = add(g, ball(0.1), green, x, 0, 0);
    spinners.push((t) => (packet.position.y = -0.3 - ((t * 0.7 + i / 3) % 1) * 0.9));
  });
  return g;
}

const texts = [
  ['Full Stack', 'Web apps from interface to database.'],
  ['AI', 'AI tools and agents built into real products.'],
  ['DevOps', 'Pipelines, containers and servers that keep things running.'],
  ['Cloud', 'Architecture that grows with the product.'],
];
const models = [laptop(), network(), servers(), cloud()];
const stage = new THREE.Group();
scene.add(stage);
models.forEach((m) => { m.visible = false; stage.add(m); });

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const buttons = [...document.querySelectorAll('.panel button')];
let current = -1, born = 0, dragging = false, lastX = 0, turn = 0, speed = 0;

function show(i) {
  if (i === current) return;
  current = i;
  born = performance.now();
  turn = 0;
  models.forEach((m, n) => (m.visible = n === i));
  buttons.forEach((b, n) => b.setAttribute('aria-pressed', n === i));
  document.getElementById('skillTitle').textContent = texts[i][0];
  document.getElementById('skillText').textContent = texts[i][1];
}
show(0);

// Scrolling steps through the models while the section is pinned; buttons jump to the matching scroll point
let pin;
if (!still && window.ScrollTrigger) {
  pin = ScrollTrigger.create({
    trigger: '#skills3d', start: 'top top', end: '+=240%', pin: true,
    onUpdate: (s) => show(Math.min(3, Math.floor(s.progress * 4))),
  });
}
buttons.forEach((b, i) => b.addEventListener('click', () => {
  show(i);
  if (pin) scrollTo(0, pin.start + ((i + 0.5) / 4) * (pin.end - pin.start));
}));

canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => { if (dragging) { speed = (e.clientX - lastX) * 0.01; turn += speed; lastX = e.clientX; } });
for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => (dragging = false));

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.position.z = 9 * Math.max(1, 1.1 / camera.aspect); // pull back on narrow screens
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas);

function frame(now) {
  const t = now / 1000, k = still ? 1 : Math.min(1, (now - born) / 900), ease = 1 - (1 - k) ** 3;
  if (!dragging) { turn += speed; speed *= 0.94; }
  stage.rotation.y = turn - 0.45 + (still ? 0 : Math.sin(t * 0.5) * 0.35 - (1 - ease) * Math.PI);
  stage.position.z = -(1 - ease) * 14; // each model flies in from the distance
  stage.position.y = still ? 0 : Math.sin(t * 1.3) * 0.08;
  if (!still) spinners.forEach((f) => f(t));
  renderer.render(scene, camera);
}
// Only draw while the section is on screen
new IntersectionObserver(([e]) => renderer.setAnimationLoop(e.isIntersecting ? frame : null)).observe(canvas);
