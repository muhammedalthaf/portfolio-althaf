// Technical skills: each group is a slide that comes forward out of depth, with its own animation and Blender model.
// Without motion (or without this script) the plain grid of cards stays as it is.
import { scenes } from './scenes.js';

const section = document.getElementById('skills');
const still = document.documentElement.classList.contains('static') || !window.ScrollTrigger;

if (!still) {
  const grid = section.querySelector('.grid');
  const cards = [...grid.children];
  section.classList.remove('flow');
  section.classList.add('show');
  const tabs = document.createElement('nav');
  tabs.className = 'skill-tabs';
  tabs.setAttribute('aria-label', 'Skill groups');

  const slides = cards.map((card, i) => {
    card.classList.remove('rise', 'panel3d');
    const copy = document.createElement('div');
    copy.className = 'copy';
    copy.append(...card.children);
    const stage = document.createElement('div');
    stage.className = 'stagebox';
    stage.innerHTML = '<canvas width="1280" height="920" aria-hidden="true"></canvas><img class="model" alt="" loading="lazy">';
    card.append(stage, copy);
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = copy.querySelector('h3').textContent;
    tabs.append(b);
    const canvas = stage.querySelector('canvas');
    return { card, ctx: canvas.getContext('2d'), model: stage.querySelector('img'), frame: -1, since: 0, i };
  });
  section.append(tabs);

  let at = 0, front = -1;
  const place = (progress) => {
    const raw = progress * (slides.length - 1), base = Math.floor(raw), f = raw - base;
    at = base + f * f * (3 - 2 * f); // linger on each slide
    const next = Math.round(at);
    if (next !== front) {
      front = next;
      slides[next].since = performance.now();
      [...tabs.children].forEach((b, n) => b.setAttribute('aria-pressed', n === next));
    }
    slides.forEach(({ card }, i) => {
      const z = (at - i) * 1500, far = Math.min(1, Math.max(0, -z / 1500));
      const x = (i % 2 ? 1 : -1) * far * innerWidth * 0.45;
      card.style.transform = `translate(-50%,-50%) translate3d(${x}px,0,${z}px) rotateY(${(i % 2 ? -1 : 1) * far * 30}deg)`;
      card.style.opacity = z > 0 ? Math.max(0, 1 - z / 350) : Math.max(0, 1 + z / 3600);
      card.style.zIndex = slides.length - i;
      card.style.visibility = card.style.opacity === '0' ? 'hidden' : 'visible';
    });
  };
  place(0);
  const pin = ScrollTrigger.create({
    trigger: section, start: 'top top', end: () => `+=${innerHeight * 5}`, pin: true, scrub: true, invalidateOnRefresh: true,
    onUpdate: (s) => place(s.progress), onRefresh: (s) => place(s.progress),
  });
  [...tabs.children].forEach((b, i) => b.addEventListener('click', () => scrollTo(0, pin.start + (i / (slides.length - 1)) * (pin.end - pin.start))));

  let raf = 0;
  function draw(now) {
    for (const s of slides) {
      if (Math.abs(s.i - at) > 1.2) continue;
      s.ctx.setTransform(2, 0, 0, 2, 0, 0);
      s.ctx.clearRect(0, 0, 640, 460);
      scenes[s.i](s.ctx, s.i === front ? Math.max(0, (now - s.since) / 1000) : 4.5); // rAF time can be just before "since"
      // the Blender model turns gently beside its scene (36 rendered angles)
      const k = Math.round(17.5 + Math.sin(now / 1500 + s.i) * 17.5);
      if (k !== s.frame) { s.frame = k; s.model.src = `img/skills/${s.i}-${String(k).padStart(2, '0')}.webp`; }
    }
    raf = requestAnimationFrame(draw);
  }
  new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); if (e.isIntersecting) raf = requestAnimationFrame(draw); }, { rootMargin: '20% 0px' }).observe(section);
}
