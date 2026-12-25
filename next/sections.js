const still = document.documentElement.classList.contains('static') || !window.ScrollTrigger;
const onScreen = (el, fn) => {
  let id = 0;
  const loop = () => { fn(); id = requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => { cancelAnimationFrame(id); if (e.isIntersecting) loop(); }).observe(el);
};

// Tools: each category is a sphere of words that keeps turning; drag to spin it
const spheres = [...document.querySelectorAll('.sphere')];
const tabs = [...document.querySelectorAll('.tabs button')];
tabs.forEach((tab, n) => tab.addEventListener('click', () => {
  tabs.forEach((t, i) => t.setAttribute('aria-pressed', i === n));
  spheres.forEach((s, i) => (s.hidden = i !== n));
}));
if (!still) {
  let spin = 0, speed = 0.004, lastX = null;
  for (const sphere of spheres) {
    sphere.addEventListener('pointerdown', (e) => { lastX = e.clientX; sphere.setPointerCapture(e.pointerId); });
    sphere.addEventListener('pointermove', (e) => { if (lastX !== null) { speed = (e.clientX - lastX) * 0.004; lastX = e.clientX; } });
    for (const t of ['pointerup', 'pointercancel']) sphere.addEventListener(t, () => (lastX = null));
  }
  onScreen(document.getElementById('tools'), () => {
    speed += (0.004 - speed) * 0.04;
    spin += speed;
    const sphere = spheres.find((s) => !s.hidden), items = sphere.children, count = items.length;
    const rx = Math.min(sphere.clientWidth * 0.38, 520), ry = sphere.clientHeight * 0.42;
    for (let i = 0; i < count; i++) {
      const y = 1 - ((i + 0.5) / count) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996 + spin;
      const near = (Math.sin(a) * r + 1) / 2;
      items[i].style.transform = `translate(-50%,-50%) translate(${Math.cos(a) * r * rx}px,${y * ry}px) scale(${0.6 + near * 0.6})`;
      items[i].style.opacity = 0.2 + near * 0.8;
      items[i].style.zIndex = Math.round(near * 100);
    }
  });

  // Cards swing in from depth as they reach the screen
  gsap.set('.rise', { opacity: 0, y: 90, rotationX: -35, transformPerspective: 900 });
  const reveal = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, i) => {
      reveal.unobserve(e.target);
      gsap.to(e.target, { opacity: 1, y: 0, rotationX: 0, duration: 0.9, delay: i * 0.09, ease: 'power3.out' });
      const num = e.target.querySelector('[data-to]');
      if (num) gsap.fromTo(num, { textContent: 0 }, { textContent: +num.dataset.to, duration: 1.6, snap: { textContent: 1 } });
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.rise').forEach((el) => reveal.observe(el));

  // Cards lean toward the mouse
  if (matchMedia('(hover: hover)').matches) {
    for (const card of document.querySelectorAll('.panel3d')) {
      card.addEventListener('pointermove', (e) => {
        const b = card.getBoundingClientRect();
        gsap.to(card, { rotationY: ((e.clientX - b.left) / b.width - 0.5) * 10, rotationX: (0.5 - (e.clientY - b.top) / b.height) * 10, duration: 0.4 });
      });
      card.addEventListener('pointerleave', () => gsap.to(card, { rotationX: 0, rotationY: 0, duration: 0.6 }));
    }
  }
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
      card.style.pointerEvents = Math.abs(z) < 300 ? 'auto' : 'none';
    });
  };
  place(0);
  ScrollTrigger.create({ trigger: '#journey', start: 'top top', end: '+=420%', pin: true, scrub: true, onUpdate: (s) => place(s.progress) });

  // Contact: photo and form assemble from different depths
  gsap.timeline({ scrollTrigger: { trigger: '#contact', start: 'top 70%' }, defaults: { ease: 'power3.out', duration: 1 } })
    .from('.portrait', { opacity: 0, x: -200, rotationY: 50, scale: 0.8 })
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
addEventListener('click', (e) => {
  const link = e.target.closest('.menu a, .cta a');
  if (!link) return;
  e.preventDefault();
  const el = document.querySelector(link.hash);
  scrollTo(0, (el.closest('.pin-spacer') || el).getBoundingClientRect().top + scrollY);
});

// the floating WhatsApp and call buttons step aside once the full ones are on screen
const reach = document.querySelector('.reach');
if (reach) new IntersectionObserver(([e]) => reach.classList.toggle('seen', e.isIntersecting)).observe(reach);
