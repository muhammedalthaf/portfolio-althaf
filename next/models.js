// Four rotating models: the text, buttons and scroll pin. The 3D itself (models3d.js) loads on approach.
const canvas = document.getElementById('model');
const texts = [
  ['Full Stack', 'Web apps from interface to database.'],
  ['AI', 'AI tools and agents built into real products.'],
  ['DevOps', 'Pipelines, containers and servers that keep things running.'],
  ['Cloud', 'Architecture that grows with the product.'],
];

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const buttons = [...document.querySelectorAll('.panel button')];
let current = -1, present = null;

function show(i) {
  if (i === current) return;
  current = i;
  present?.(i);
  buttons.forEach((b, n) => b.setAttribute('aria-pressed', n === i));
  document.getElementById('skillTitle').textContent = texts[i][0];
  document.getElementById('skillText').textContent = texts[i][1];
}
show(0);

new IntersectionObserver(async ([e], observer) => {
  if (!e.isIntersecting) return;
  observer.disconnect();
  const { default: create } = await import('./models3d.js?v=1');
  present = create(canvas);
  present(current);
}, { rootMargin: '150% 0px' }).observe(canvas);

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
