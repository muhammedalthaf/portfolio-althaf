// Contact avatar: the flat artwork is pushed into relief by its depth map, so it turns with the pointer.
import { turn } from './turn.js?v=3';

const box = document.querySelector('.avatar3d');
const canvas = box.querySelector('canvas');
box.querySelectorAll('.orb').forEach((orb, i) => {
  const n = orb.getAttribute('src').match(/(\d)-18/)[1];
  turn(orb, (f) => `/next/img/skills/${n}-${f}.webp`, 36, { period: 4 + i * 0.6, phase: i / 4, model: `/next/models/${n}.glb` });
});
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let THREE, renderer, scene, camera; // set up once the section is near

const load = (src) => new THREE.TextureLoader().loadAsync(src);
let mesh, px = 0, py = 0, x = 0, y = 0;
addEventListener('pointermove', (e) => {
  const b = box.getBoundingClientRect();
  px = Math.max(-1, Math.min(1, (e.clientX - b.left - b.width / 2) / innerWidth * 2));
  py = Math.max(-1, Math.min(1, (e.clientY - b.top - b.height / 2) / innerHeight * 2));
});

function frame(now) {
  const t = now / 1000;
  x += (px - x) * 0.06; y += (py - y) * 0.06;
  if (mesh) {
    mesh.rotation.y = still ? 0 : x * 0.32 + Math.sin(t * 0.7) * 0.1;
    mesh.rotation.x = still ? 0 : y * 0.1;
    mesh.position.y = still ? 0 : Math.sin(t * 1.4) * 0.03;
  }
  renderer.render(scene, camera);
}
const resize = () => {
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  camera.aspect = canvas.clientWidth / canvas.clientHeight || 2 / 3;
  camera.updateProjectionMatrix();
};

new IntersectionObserver(async ([e], observer) => {
  if (!e.isIntersecting) return;
  observer.disconnect();
  THREE = await import('./vendor/three.min.js?v=3');
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // show the artwork's colours untouched
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(28, 2 / 3, 0.1, 50);
  camera.position.z = 6.4;
  const [map, depth] = await Promise.all([load('/next/img/avatar.webp'), load('/next/img/avatar-depth.png')]);
  mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 3.15, 200, 300), new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { map: { value: map }, depth: { value: depth } },
    vertexShader: `uniform sampler2D depth; varying vec2 v;
      void main() { v = uv; vec3 p = position; p.z += texture2D(depth, uv).r * 0.55;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform sampler2D map; varying vec2 v;
      void main() { vec4 c = texture2D(map, v); if (c.a < 0.04) discard;
        gl_FragColor = vec4(c.rgb, c.a * smoothstep(0.0, 0.12, v.y)); }`,
  }));
  scene.add(mesh);
  box.classList.add('ready');
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([v]) => renderer.setAnimationLoop(v.isIntersecting ? frame : null)).observe(box);
}, { rootMargin: '100% 0px' }).observe(box);
