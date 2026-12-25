// Featured projects: they launch out of the laptop, with the agents wired into it. The plain grid stays one click away.
import { turn } from './turn.js?v=3';

const section = document.getElementById('work');
const still = document.documentElement.classList.contains('static') || !window.ScrollTrigger;

if (!still) {
  const grid = section.querySelector('.grid');
  const cards = [...grid.children];
  cards.forEach((c) => c.classList.remove('rise'));
  const agents = ['planner', 'coder', 'reviewer', 'tester'];
  const scene = document.createElement('div');
  scene.className = 'factory';
  scene.innerHTML = `<svg class="links" aria-hidden="true">${agents.map(() => '<path/>').join('')}</svg>
    <div class="maker"><div class="halo"></div><img src="/next/img/avatar.webp" alt="Muhammed Althaf's avatar at a laptop" loading="lazy"><i class="beam"></i></div>
    ${agents.map((a) => `<figure class="agent ${a}"><img src="/next/img/fx/bot-${a}.webp" alt="" loading="lazy"><figcaption>${a}</figcaption></figure>`).join('')}
    <p class="count" aria-live="polite"></p>`;
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'view-all';
  toggle.textContent = `View all ${cards.length} at once`;
  section.querySelector('header').after(toggle);
  grid.before(scene);
  section.classList.remove('flow');
  section.classList.add('factory-on');

  const maker = scene.querySelector('.maker'), count = scene.querySelector('.count'), svg = scene.querySelector('.links');
  const bots = [...scene.querySelectorAll('.agent')], paths = [...svg.children];
  bots.forEach((bot, i) => turn(bot.querySelector('img'), (f) => `/next/img/fx/spin-${agents[i]}-${f}.webp`, 24, { period: 3.5 + i * 0.5, phase: i / 4 }));
  const perBatch = () => 3;
  if (innerWidth <= 760) swipeDeck();
  else launchView();

  // Phones: swipe sideways through the projects; the page itself scrolls normally
  function swipeDeck() {
    section.classList.add('swipe');
    let shown = -1;
    const update = () => {
      const i = Math.min(cards.length - 1, Math.round(grid.scrollLeft / (cards[0].offsetWidth + 14)));
      if (i === shown) return;
      shown = i;
      count.textContent = `${i + 1} of ${cards.length} · swipe`;
      cards.forEach((c, n) => c.classList.toggle('on', n === i));
      bots.forEach((b, n) => b.classList.toggle('busy', n === i % bots.length));
      maker.classList.remove('launch'); void maker.offsetWidth; maker.classList.add('launch');
    };
    grid.addEventListener('scroll', () => { if (!section.classList.contains('all')) update(); }, { passive: true });
    update();
    toggle.addEventListener('click', () => {
      const all = section.classList.toggle('all');
      toggle.textContent = all ? 'Back to swiping' : `View all ${cards.length} at once`;
      ScrollTrigger.refresh();
      section.scrollIntoView();
    });
  }

  function launchView() {
    let progress = 0, lastBatch = -1, origin = { x: 0, y: 0 };

    // where the laptop sits inside the artwork
    function measure() {
      const s = section.getBoundingClientRect(), m = maker.getBoundingClientRect(), g = grid.getBoundingClientRect();
      const lx = m.left + m.width * 0.22, ly = m.top + m.height * 0.72;
      origin = { x: lx - (g.left + g.width / 2), y: ly - (g.top + g.height / 2) };
      bots.forEach((bot, i) => {
        const b = bot.getBoundingClientRect();
        const x = b.left + b.width / 2 - s.left, y = b.top + b.height * 0.45 - s.top;
        paths[i].setAttribute('d', `M${x} ${y} Q ${(x + lx - s.left) / 2} ${y + 70} ${lx - s.left} ${ly - s.top}`);
      });
    }

    function place() {
      const per = perBatch(), batches = Math.ceil(cards.length / per);
      const at = progress * (batches - 1) + 0.999; // the first batch is out as soon as the section arrives
      cards.forEach((card, i) => {
        const batch = Math.floor(i / per), slot = i % per;
        const age = at - batch - slot * 0.08; // <0 still in the laptop, 1 on display, >1 leaving
        const out = Math.min(1, Math.max(0, age / 0.8)), gone = Math.min(1, Math.max(0, (age - 1.35) / 0.6));
        const k = 1 - (1 - out) ** 3;
        const x = (slot - (per - 1) / 2) * (card.offsetWidth + 18);
        const px = origin.x + (x - origin.x) * k, py = origin.y * (1 - k) - gone * 120;
        card.style.transform = `translate(-50%,-50%) translate(${px}px,${py - Math.sin(k * Math.PI) * 60}px) scale(${0.08 + 0.92 * k - gone * 0.25}) rotate(${(1 - k) * (slot - 1) * 14}deg)`;
        const opacity = Math.min(1, out * 3) * (1 - gone);
        card.style.opacity = opacity;
        card.style.visibility = opacity > 0.01 ? 'visible' : 'hidden';
        card.style.pointerEvents = k > 0.9 && gone < 0.1 ? 'auto' : 'none';
      });
      const batch = Math.min(batches - 1, Math.max(0, Math.floor(at - 0.5)));
      if (batch !== lastBatch) {
        lastBatch = batch;
        count.textContent = `Shipped ${Math.min(cards.length, (batch + 1) * per)} of ${cards.length}`;
        maker.classList.remove('launch'); void maker.offsetWidth; maker.classList.add('launch');
        paths.forEach((p, i) => p.classList.toggle('busy', i === batch % paths.length));
        bots.forEach((b, i) => b.classList.toggle('busy', i === batch % bots.length));
      }
    }

    const pin = ScrollTrigger.create({
      trigger: section, start: 'top top', end: () => `+=${innerHeight * 4}`, pin: true, scrub: true, invalidateOnRefresh: true,
      onUpdate: (s) => { progress = s.progress; place(); },
      onRefresh: (s) => { progress = s.progress; if (!section.classList.contains('all')) { measure(); place(); } },
    });
    measure(); place();

    toggle.addEventListener('click', () => {
      const all = section.classList.toggle('all');
      toggle.textContent = all ? 'Back to the launch view' : `View all ${cards.length} at once`;
      if (all) {
        pin.disable(true);
        section.classList.add('flow');
        cards.forEach((c) => c.removeAttribute('style'));
      } else {
        section.classList.remove('flow');
        pin.enable();
        lastBatch = -1;
      }
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
      scrollTo(0, (section.closest('.pin-spacer') || section).getBoundingClientRect().top + scrollY);
    });
  }
}
