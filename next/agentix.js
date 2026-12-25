// Agentix: one product is assembled on a desk as you scroll, one delivery stage at a time.
// The frames are rendered in Blender (scripts/render-agentix-story.py); story.json says where the labels point.
const section = document.getElementById('agentix');
const still = document.documentElement.classList.contains('static') || !window.ScrollTrigger
  || matchMedia('(prefers-reduced-motion: reduce)').matches;
const dir = '/next/img/agentix/', version = '?v=1';
const labels = [
  ['Client chats', 'Intake notes'], ['Spec & plan', 'Data model'], ['Screen designs', 'Options compared'],
  ['Claude Code', 'Codex agents'], ['Test cases run', 'Results recorded'], ['App releases', 'Clients worldwide'],
];
const sdlc = section.querySelector('.sdlc');

if (still) {
  const picture = Object.assign(document.createElement('img'), { className: 'story-still', src: `${dir}s-143.webp${version}`, loading: 'lazy', alt: 'A desk holding client notes, a specification, a laptop running the finished product, a phone and a globe' });
  sdlc.querySelector('header').after(picture);
} else start().catch((error) => console.warn('Agentix story unavailable', error));

async function start() {
  // the pin is created at once, so later sections measure their positions after it
  sdlc.classList.add('story');
  const beats = sdlc.querySelector('.ring3d'), cards = [...beats.children], dots = [...sdlc.querySelectorAll('.steps i')];
  beats.className = 'beats';
  const film = document.createElement('div');
  film.className = 'film';
  film.innerHTML = '<canvas role="img" aria-label="A product being assembled on a desk, stage by stage"></canvas><svg aria-hidden="true"><path/><circle r="5"/><path/><circle r="5"/></svg><span></span><span></span>';
  sdlc.append(film);
  const canvas = film.querySelector('canvas'), ctx = canvas.getContext('2d');
  const tags = [...film.querySelectorAll('span')], lines = [...film.querySelectorAll('path')], pins = [...film.querySelectorAll('circle')];

  const stages = 6, per = 12, total = stages * per, BUILD = 0.68; // share of each stage's scroll that animates
  let target = 0, shown = -1, at = 0, stage = -1, points = null, frames = [], raf = 0;

  const aim = (progress) => {
    const x = Math.min(stages - 0.0001, progress * stages), s = Math.floor(x);
    target = s * per + Math.min(1, (x - s) / BUILD) * (per - 1);
  };
  ScrollTrigger.create({
    trigger: sdlc, start: 'top top', end: () => `+=${innerHeight * stages}`, pin: true, invalidateOnRefresh: true,
    onUpdate: (s) => aim(s.progress), onRefresh: (s) => { aim(s.progress); shown = -1; },
  });
  points = (await (await fetch(`${dir}story.json${version}`)).json()).points.filter((_, i) => i % 2); // every other rendered step

  const small = matchMedia('(max-width:760px)').matches;
  const load = (i) => new Promise((done) => {
    const image = new Image();
    image.onload = () => { frames[i] = image; shown = -1; done(); };
    image.onerror = done;
    image.src = `${dir}${small ? 'm' : 's'}-${String(i * 2 + 1).padStart(3, '0')}.webp${version}`;
  });
  new IntersectionObserver(async ([e], observer) => {
    if (!e.isIntersecting) return;
    observer.disconnect();
    for (const step of [6, 2, 1]) { // rough pass first, so scrolling early still shows the story
      await Promise.all(Array.from({ length: total }, (_, i) => i).filter((i) => i % step === step - 1 && !frames[i]).map(load));
    }
  }, { rootMargin: '200% 0px' }).observe(sdlc);

  const nearest = (i) => {
    for (let d = 0; d < total; d++) { if (frames[i - d]) return frames[i - d]; if (frames[i + d]) return frames[i + d]; }
  };
  function draw(position) {
    const index = Math.round(position), image = nearest(Math.floor(position));
    const w = film.clientWidth, h = film.clientHeight, ratio = Math.min(2, devicePixelRatio || 1);
    if (!image || !w) return false;
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
    // fit the 4:3 picture; narrow screens crop a little off the sides so the objects stay large
    const fw = Math.min(w * (small ? 1.14 : 1), h * 4 / 3), fh = fw * 3 / 4, x = (w - fw) / 2, y = (h - fh) / 2;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(image, x, y, fw, fh);
    const next = frames[Math.floor(position) + 1], blend = position % 1;
    if (next && blend > 0.02) { // cross-fade to the following frame, so the movement stays fluid
      ctx.globalAlpha = blend;
      ctx.drawImage(next, x, y, fw, fh);
      ctx.globalAlpha = 1;
    }
    // fade the sides and bottom, so the desk melts into the page instead of ending at the picture's edge
    ctx.globalCompositeOperation = 'destination-out';
    for (const [x0, y0, x1, y1] of [[x, 0, x + fw * 0.09, 0], [x + fw, 0, x + fw * 0.91, 0], [0, y + fh, 0, y + fh * 0.89]]) {
      const fade = ctx.createLinearGradient(x0, y0, x1, y1);
      fade.addColorStop(0, '#000');
      fade.addColorStop(1, '#0000');
      ctx.fillStyle = fade;
      ctx.fillRect(Math.min(x0, x1) - (y0 === y1 ? 2 : 0), y0 === y1 ? 0 : y1, y0 === y1 ? Math.abs(x1 - x0) + 4 : w, y0 === y1 ? h : y0 - y1 + 2);
    }
    ctx.globalCompositeOperation = 'source-over';
    const landed = index % per > per * 0.6;
    points[index].forEach(([px, py], i) => {
      const ax = x + px * fw, ay = y + py * fh, tag = tags[i];
      const side = i === 0 ? -1 : 1, tw = tag.offsetWidth, th = tag.offsetHeight;
      const tx = Math.max(4, Math.min(w - tw - 4, ax + side * (small ? 24 : 70) - tw / 2));
      const ty = Math.max(4, ay - (small ? 62 : 100) - i * 14);
      tag.style.transform = `translate(${tx}px,${ty}px)`;
      lines[i].setAttribute('d', `M${ax} ${ay}L${tx + tw / 2} ${ty + th}`);
      pins[i].setAttribute('cx', ax);
      pins[i].setAttribute('cy', ay);
    });
    film.classList.toggle('labelled', landed);
    return true;
  }
  function frame() {
    const goal = Math.round(target); // always come to rest on a single sharp frame
    at += (goal - at) * 0.16; // ease there, so a jumpy wheel still plays smoothly
    if (Math.abs(goal - at) < 0.05) at = goal;
    const index = Math.round(at), s = Math.floor(index / per);
    if (s !== stage) {
      stage = s;
      cards.forEach((c, i) => c.classList.toggle('on', i === s));
      dots.forEach((d, i) => d.classList.toggle('on', i <= s));
      tags.forEach((t, i) => (t.textContent = labels[s][i]));
      shown = -1;
    }
    if (at !== shown && draw(at)) shown = at;
    raf = requestAnimationFrame(frame);
  }
  new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); if (e.isIntersecting) raf = requestAnimationFrame(frame); }, { rootMargin: '10% 0px' }).observe(sdlc);
  addEventListener('resize', () => (shown = -1));
}
