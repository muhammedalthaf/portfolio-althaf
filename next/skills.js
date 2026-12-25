// Technical skills: each group is a slide that comes forward out of depth, with its own animation and Blender model.
// Without motion (or without this script) the plain grid of cards stays as it is.
import { scenes } from './scenes.js?v=1';
import { turn } from './turn.js?v=3';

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
    stage.innerHTML = '<canvas width="1280" height="920" aria-hidden="true"></canvas>';
    const show = document.createElement('div');
    show.className = 'showcase';
    show.innerHTML = '<i class="beam"></i><i class="disc"></i><img class="model" alt="" loading="lazy"><b></b>';
    show.querySelector('b').textContent = copy.querySelector('h3').textContent;
    card.style.setProperty('--a', ['#35d6ff', '#3dffa8', '#5b8cff', '#c56bff', '#ff4fb0', '#8f7bff'][i]);
    card.classList.add('opening'); // a slide arrives with its model large, then the model settles
    card.append(stage, show, copy);
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = copy.querySelector('h3').textContent;
    tabs.append(b);
    const canvas = stage.querySelector('canvas');
    const model = show.querySelector('img');
    model.src = `/next/img/skills/${i}-18.webp`;
    turn(model, (f) => `/next/img/skills/${i}-${f}.webp`, 36, { period: 4.5, phase: i / 6, drag: true, model: `/next/models/${i}.glb` });
    const slide = { card, show, ctx: canvas.getContext('2d'), since: 0, i, timer: 0 };
    show.addEventListener('click', () => { if (matchMedia('(max-width:760px)').matches && !card.classList.contains('opening')) open(slide); });
    return slide;
  });
  section.append(tabs);

  let at = 0, front = -1, seen = false;
  // scroll distances in screen heights: every slide rests for the same stretch, and every change takes the same stretch
  const HOLD = 1, MOVE = 0.45, last = slides.length - 1, total = slides.length * HOLD + last * MOVE;
  const middle = (i) => (i * (HOLD + MOVE) + HOLD / 2) / total; // progress at the middle of slide i's rest
  const settle = (progress) => { // if scrolling stops mid-change, finish the change
    const u = progress * total, i = Math.floor(u / (HOLD + MOVE)), over = u - i * (HOLD + MOVE) - HOLD;
    if (over <= 0 || i >= last) return progress;
    return (over < MOVE / 2 ? i * (HOLD + MOVE) + HOLD - 0.02 : (i + 1) * (HOLD + MOVE) + 0.02) / total;
  };
  // hold the model big in the middle of the slide, then let it glide to its pedestal
  function open(s, hold = 1200) {
    const { card, show } = s;
    const size = Math.min(1.8, (card.clientHeight * 1.04) / Math.min(show.offsetWidth, show.offsetHeight * 1.12)); // the model is square
    card.style.setProperty('--x', `${card.clientWidth / 2 - show.offsetLeft - show.offsetWidth / 2}px`);
    card.style.setProperty('--y', `${card.clientHeight / 2 - show.offsetTop - show.offsetHeight / 2}px`);
    card.style.setProperty('--s', size);
    card.classList.add('opening');
    s.since = performance.now() + hold; // its animation starts when the model has moved aside
    clearTimeout(s.timer);
    s.timer = setTimeout(() => card.classList.remove('opening'), hold);
  }
  const place = (progress) => {
    const u = progress * total, i = Math.min(last, Math.floor(u / (HOLD + MOVE)));
    const f = i === last ? 0 : Math.max(0, (u - i * (HOLD + MOVE) - HOLD) / MOVE);
    at = i + f * f * (3 - 2 * f);
    const next = Math.round(at);
    if (next !== front) {
      front = next;
      if (seen) open(slides[next]);
      [...tabs.children].forEach((b, n) => b.setAttribute('aria-pressed', n === next));
    }
    slides.forEach(({ card }, i) => {
      // the same path in and out: in from the right and from behind, out to the left and back
      const d = at - i, away = Math.min(1, Math.abs(d)), side = d < 0 ? 1 : -1;
      card.style.transform = `translate(-50%,-50%) translate3d(${side * away * innerWidth * 0.5}px,0,${-away * 900}px) rotateY(${-side * away * 30}deg)`;
      card.style.opacity = Math.max(0, 1 - away * 1.9); // one gone before the next is clear, so text never overlaps
      card.style.zIndex = slides.length - Math.round(Math.abs(d));
      card.style.visibility = card.style.opacity === '0' ? 'hidden' : 'visible';
    });
  };
  place(0);
  for (const s of slides) { // size the large pose of every slide that has not arrived yet
    s.card.style.setProperty('--x', `${s.card.clientWidth / 2 - s.show.offsetLeft - s.show.offsetWidth / 2}px`);
    s.card.style.setProperty('--y', `${s.card.clientHeight / 2 - s.show.offsetTop - s.show.offsetHeight / 2}px`);
  }
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !seen) { seen = true; open(slides[front]); } }, { threshold: 0.6 }).observe(section);
  const pin = ScrollTrigger.create({
    trigger: section, start: 'top top', end: () => `+=${innerHeight * total}`, pin: true, scrub: true, invalidateOnRefresh: true,
    snap: { snapTo: settle, delay: 0.15, duration: { min: 0.25, max: 0.6 }, ease: 'power1.inOut' },
    onUpdate: (s) => place(s.progress), onRefresh: (s) => place(s.progress),
  });
  [...tabs.children].forEach((b, i) => b.addEventListener('click', () => scrollTo(0, pin.start + middle(i) * (pin.end - pin.start))));

  let raf = 0;
  function draw(now) {
    for (const s of slides) {
      if (Math.abs(s.i - at) > 1.2) continue;
      s.ctx.setTransform(2, 0, 0, 2, 0, 0);
      s.ctx.clearRect(0, 0, 640, 460);
      scenes[s.i](s.ctx, s.i === front ? Math.max(0, (now - s.since) / 1000) : 4.5); // rAF time can be just before "since"
    }
    raf = requestAnimationFrame(draw);
  }
  new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); if (e.isIntersecting) raf = requestAnimationFrame(draw); }, { rootMargin: '20% 0px' }).observe(section);
}
