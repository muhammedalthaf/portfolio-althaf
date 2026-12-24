const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Star field: points in 3D space that drift toward the viewer as you scroll
const cv = document.getElementById('stars'), cx = cv.getContext('2d');
const stars = Array.from({ length: 260 }, () => [Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random()]);
function drawStars() {
  const w = (cv.width = innerWidth), h = (cv.height = innerHeight);
  for (const [x, y, z] of stars) {
    const d = ((((z - scrollY / 4000) % 1) + 1) % 1) * 0.9 + 0.1;
    cx.fillStyle = `rgba(150,170,255,${1 - d})`;
    cx.fillRect(w / 2 + (x * w * 0.3) / d, h / 2 + (y * h * 0.3) / d, 1.6 / d / 2, 1.6 / d / 2);
  }
}
addEventListener('scroll', drawStars, { passive: true });
addEventListener('resize', drawStars);
drawStars();

if (reduce || !window.gsap) {
  document.documentElement.classList.add('static');
} else {
  gsap.registerPlugin(ScrollTrigger);
  if (window.Lenis) {
    const lenis = new Lenis();
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // 1. Entrance: each layer arrives from its own depth
  gsap.timeline({ defaults: { ease: 'power3.out', duration: 1.2 } })
    .from('.floor, .ring', { opacity: 0, scale: 0.6 })
    .from('.giant span', { opacity: 0, z: -900, rotationX: 70, stagger: 0.15 }, 0.2)
    .from('.person img', { opacity: 0, y: 140, scale: 0.85 }, 0.5)
    .from('.chip', { opacity: 0, z: 700, rotationY: () => gsap.utils.random(-80, 80), stagger: 0.14 }, 0.9);

  // 2. Mouse tilt: nearer layers move further than distant ones
  const layers = gsap.utils.toArray('[data-depth]').map((el) => ({
    d: +el.dataset.depth,
    x: gsap.quickTo(el, 'x', { duration: 0.8, ease: 'power3' }),
    y: gsap.quickTo(el, 'y', { duration: 0.8, ease: 'power3' }),
  }));
  addEventListener('pointermove', (e) => {
    const px = e.clientX / innerWidth - 0.5, py = e.clientY / innerHeight - 0.5;
    for (const l of layers) { l.x(px * l.d); l.y(py * l.d * 0.5); }
  });

  // 3. Hero scroll: you move aside, the chips fly past the camera, the intro appears
  const narrow = () => innerWidth <= 760;
  gsap.timeline({ scrollTrigger: { trigger: '#hero', start: 'top top', end: '+=160%', scrub: 1, pin: true, invalidateOnRefresh: true } })
    .to('.hint', { opacity: 0, duration: 0.1 }, 0)
    // explicit start values: a refresh during the entrance must not record the chips as invisible
    .fromTo('.chip', { xPercent: 0, scale: 1, opacity: 1 }, { xPercent: (i) => (i % 2 ? 250 : -250), scale: 2.2, opacity: 0, duration: 0.5, immediateRender: false }, 0)
    .to('.giant', { scale: 1.5, opacity: 0, duration: 0.55 }, 0)
    .to('.person-move', { x: () => (narrow() ? 0 : -innerWidth * 0.24), y: () => (narrow() ? innerHeight * 0.12 : 0), scale: 1.08, duration: 0.65 }, 0.1)
    .fromTo('.intro', { autoAlpha: 0, x: 120, rotationY: -35 }, { autoAlpha: 1, x: 0, rotationY: 0, duration: 0.4 }, 0.55)
    .to({}, { duration: 0.2 });

  // 4. Projects: each card flies out of the distance into its place
  const cards = gsap.utils.toArray('#work article');
  const cols = () => (narrow() ? 2 : 3);
  const slot = (i) => {
    const card = cards[i], c = cols(), rows = Math.ceil(cards.length / c);
    return {
      x: (i % c - (c - 1) / 2) * (card.offsetWidth + 20),
      y: (Math.floor(i / c) - (rows - 1) / 2) * (card.offsetHeight + 20),
    };
  };
  gsap.set(cards, { xPercent: -50, yPercent: -50 });
  const tl = gsap.timeline({ scrollTrigger: { trigger: '#work', start: 'top top', end: '+=220%', scrub: 1, pin: true, invalidateOnRefresh: true } });
  cards.forEach((card, i) => {
    tl.fromTo(card,
      { x: () => slot(i).x * 2.4, y: () => slot(i).y * 2.4, z: -2600, rotationY: i % 2 ? 75 : -75, rotationX: 25, autoAlpha: 0 },
      { x: () => slot(i).x, y: () => slot(i).y, z: 0, rotationY: 0, rotationX: 0, autoAlpha: 1, duration: 1, ease: 'power2.out' },
      i * 0.45);
  });
  tl.to({}, { duration: 0.6 });
}
