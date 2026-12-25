// AI section as a live console: pick an area, the answer is written out and its tools are "called" one by one.
import { turn } from './turn.js?v=3';

const section = document.getElementById('ai');
if (!document.documentElement.classList.contains('static')) {
  const grid = section.querySelector('.grid');
  const areas = [...grid.children].map((c) => ({
    title: c.querySelector('h3').textContent,
    text: c.querySelector('p').textContent,
    tools: [...c.querySelectorAll('li')].map((l) => l.textContent),
  }));

  const console_ = document.createElement('div');
  console_.className = 'console rise';
  console_.innerHTML = `<div class="core"><i></i><i></i><i></i><img class="chip3d" src="/next/img/skills/5-18.webp" alt=""></div>
    <div class="chat">
      <div class="bar"><b></b><b></b><b></b><span>althaf.ai</span><em>ready</em></div>
      <div class="ask" role="group" aria-label="Choose an AI area">${areas.map((a, i) => `<button type="button" aria-pressed="false" data-i="${i}">${a.title.replace('&', '&amp;')}</button>`).join('')}</div>
      <div class="log"><p class="you"></p><p class="reply"></p><ul class="calls"></ul></div>
    </div>`;
  grid.replaceWith(console_);
  turn(console_.querySelector('.chip3d'), (f) => `/next/img/skills/5-${f}.webp`, 36, { period: 6, model: '/next/models/5.glb' });

  const [you, reply, calls, status] = ['.you', '.reply', '.calls', 'em'].map((s) => console_.querySelector(s));
  const buttons = [...console_.querySelectorAll('button')];
  let current = 0, run = 0, picked = false, visible = false;

  async function play(i) {
    const id = ++run, a = areas[i], wait = (ms) => new Promise((r) => setTimeout(r, ms));
    current = i;
    buttons.forEach((b, n) => b.setAttribute('aria-pressed', n === i));
    you.textContent = `> What can you do with ${a.title}?`;
    reply.textContent = '';
    calls.replaceChildren();
    console_.classList.add('thinking');
    status.textContent = 'thinking…';
    await wait(500);
    for (let n = 3; id === run && n < a.text.length + 3; n += 3) {
      reply.textContent = a.text.slice(0, n);
      await wait(16);
    }
    for (const tool of a.tools) {
      if (id !== run) return;
      const li = document.createElement('li');
      li.textContent = tool;
      calls.append(li);
      await wait(90);
    }
    if (id !== run) return;
    console_.classList.remove('thinking');
    status.textContent = `${a.tools.length} tools ready`;
    await wait(3500);
    // keeps going on its own until the visitor picks something
    if (id === run && !picked && visible) play((current + 1) % areas.length);
  }

  buttons.forEach((b) => b.addEventListener('click', () => { picked = true; play(+b.dataset.i); }));
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) play(current);
    else run++;
  }, { threshold: 0.25 }).observe(console_);
}
