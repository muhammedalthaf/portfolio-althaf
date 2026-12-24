const still = document.documentElement.classList.contains('static') || !window.ScrollTrigger;
const onScreen = (el, fn) => {
  let id = 0;
  const loop = () => { fn(); id = requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => { cancelAnimationFrame(id); if (e.isIntersecting) loop(); }).observe(el);
};

// Tools: words spread evenly over a sphere that keeps turning; drag to spin it
if (!still) {
  const sphere = document.querySelector('.sphere');
  const items = [...sphere.children];
  const points = items.map((_, i) => {
    const y = 1 - ((i + 0.5) / items.length) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
  let spin = 0, speed = 0.004, lastX = null;
  sphere.addEventListener('pointerdown', (e) => { lastX = e.clientX; sphere.setPointerCapture(e.pointerId); });
  sphere.addEventListener('pointermove', (e) => { if (lastX !== null) { speed = (e.clientX - lastX) * 0.004; lastX = e.clientX; } });
  for (const t of ['pointerup', 'pointercancel']) sphere.addEventListener(t, () => (lastX = null));
  onScreen(sphere, () => {
    speed += (0.004 - speed) * 0.04;
    spin += speed;
    const rx = Math.min(sphere.clientWidth * 0.38, 520), ry = sphere.clientHeight * 0.42;
    items.forEach((el, i) => {
      const [x, y, z] = points[i];
      const px = x * Math.cos(spin) + z * Math.sin(spin), pz = z * Math.cos(spin) - x * Math.sin(spin);
      const near = (pz + 1) / 2;
      el.style.transform = `translate(-50%,-50%) translate(${px * rx}px,${y * ry}px) scale(${0.6 + near * 0.6})`;
      el.style.opacity = 0.2 + near * 0.8;
      el.style.zIndex = Math.round(near * 100);
    });
  });
}

// Experience: scrolling flies the camera forward through the roles
if (!still) {
  const jobs = [...document.querySelectorAll('.job')];
  const place = (progress) => {
    const raw = progress * (jobs.length - 1), base = Math.floor(raw), f = raw - base;
    const at = base + f * f * (3 - 2 * f); // linger on each role
    jobs.forEach((card, i) => {
      const z = (at - i) * 1400, far = Math.min(1, Math.max(0, -z / 1400));
      const x = (i % 2 ? 1 : -1) * far * innerWidth * 0.55;
      card.style.transform = `translate(-50%,-50%) translate3d(${x}px,0,${z}px) rotateY(${(i % 2 ? -1 : 1) * far * 28}deg)`;
      card.style.opacity = z > 0 ? Math.max(0, 1 - z / 350) : Math.max(0, 1 + z / 4200);
      card.style.zIndex = jobs.length - i;
    });
  };
  place(0);
  ScrollTrigger.create({ trigger: '#journey', start: 'top top', end: '+=350%', pin: true, scrub: true, onUpdate: (s) => place(s.progress) });

  // Contact: photo and form assemble from different depths
  gsap.timeline({ scrollTrigger: { trigger: '#contact', start: 'top 70%' }, defaults: { ease: 'power3.out', duration: 1 } })
    .from('.portrait img', { opacity: 0, x: -200, rotationY: 50, scale: 0.8 })
    .from('.talk > .eyebrow, .talk > h2', { opacity: 0, z: -600, stagger: 0.1 }, 0.2)
    .from('#mail > *', { opacity: 0, z: 500, rotationX: -70, stagger: 0.12 }, 0.4)
    .from('.links a', { opacity: 0, y: 40, stagger: 0.07 }, 0.9);
  ScrollTrigger.refresh();
}

document.getElementById('mail').addEventListener('submit', (e) => {
  e.preventDefault();
  const d = new FormData(e.target);
  const q = (v) => encodeURIComponent(v);
  location.href = `mailto:muhammedalthaf.althaf@gmail.com?subject=${q(d.get('subject') || 'Portfolio enquiry')}&body=${q(d.get('message') + '\n\n' + d.get('name'))}`;
});

// Menu: pinned sections sit inside a spacer, so scroll to that
document.querySelector('.menu').addEventListener('click', (e) => {
  const link = e.target.closest('a');
  if (!link) return;
  e.preventDefault();
  const el = document.querySelector(link.hash);
  scrollTo(0, (el.closest('.pin-spacer') || el).getBoundingClientRect().top + scrollY);
});
