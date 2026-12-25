// About: a 3D workstation beside the bio, which lights up word by word. Every word stays readable the whole time.
import { turn } from './turn.js?v=3';
const section = document.getElementById('about');
const bio = section.querySelector('.bio');
const row = document.createElement('div');
row.className = 'about-row';
bio.before(row);
// a 3D workstation, with the industries from the bio orbiting it
const desk = document.createElement('div');
desk.className = 'workstation';
desk.innerHTML = '<img src="/next/img/about/desk-18.webp" alt="3D developer workstation" loading="lazy"><ul aria-label="Industries"></ul>';
const chips = ['Healthcare', 'Fintech', 'Satellite telecom', 'Vehicle telematics', 'Enterprise']
  .map((name) => desk.querySelector('ul').appendChild(Object.assign(document.createElement('li'), { textContent: name })));
row.append(desk, bio);
turn(desk.querySelector('img'), (f) => `/next/img/about/desk-${f}.webp`, 36, { period: 7, drag: true, model: '/next/models/desk.glb' });

if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.classList.contains('static')) {
  // wrap each word, keeping elements such as the years counter in place
  const keys = /^(healthcare|fintech|satellite|telecom|vehicle|telematics|enterprise|AI-powered|AI-first|Digital-01|OpenAI|RAG|Perplexity|Vertex)\W*$/i;
  const words = [];
  const split = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) {
        child.replaceWith(...child.textContent.split(/(\s+)/).map((part) => {
          if (!part.trim()) return document.createTextNode(part);
          const span = Object.assign(document.createElement('span'), { textContent: part, className: keys.test(part) ? 'w key' : 'w' });
          words.push(span);
          return span;
        }));
      } else if (child.classList.contains('yrs')) {
        child.classList.add('w', 'key');
        words.push(child);
      } else split(child);
    }
  };
  bio.querySelectorAll('p').forEach(split);
  bio.classList.add('sweeping');
  new IntersectionObserver(([e], observer) => {
    if (!e.isIntersecting) return;
    observer.disconnect();
    words.forEach((w, i) => setTimeout(() => w.classList.add('lit'), 250 + i * 32));
    section.querySelectorAll('.stat').forEach((s, i) => setTimeout(() => s.classList.add('filled'), 500 + i * 200));
  }, { threshold: 0.4 }).observe(bio);

  // the chips circle the desk on a tilted ring: smaller and behind it at the back, larger and in front
  desk.classList.add('orbiting');
  let raf = 0;
  const orbit = (now) => {
    const w = desk.clientWidth, h = desk.clientHeight;
    chips.forEach((chip, i) => {
      const a = now / 3200 + (i / chips.length) * Math.PI * 2, depth = Math.sin(a);
      const x = w / 2 + Math.cos(a) * (w - chip.offsetWidth) / 2 - chip.offsetWidth / 2;
      const y = h * 0.54 + depth * h * 0.4 - chip.offsetHeight / 2;
      chip.style.transform = `translate(${x}px,${y}px) scale(${0.9 + depth * 0.12})`;
      chip.style.zIndex = depth > 0 ? 3 : 0;
      chip.style.opacity = 0.8 + depth * 0.2;
    });
    raf = requestAnimationFrame(orbit);
  };
  new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); if (e.isIntersecting) raf = requestAnimationFrame(orbit); }).observe(desk);
}
