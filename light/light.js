const $ = selector => document.querySelector(selector);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const dialog = $('dialog');
const menu = $('#menu');
const toggle = $('#toggle');
const sections = [...document.querySelectorAll('main section')];
const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => clamp(x) ** 2 * (3 - 2 * clamp(x));

function setMenu(open) {
  toggle.setAttribute('aria-expanded', open);
  menu.classList.toggle('open', open);
}
toggle.onclick = () => setMenu(!menu.classList.contains('open'));
document.addEventListener('click', e => {
  if (!toggle.contains(e.target)) setMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.classList.contains('open')) {
    setMenu(false);
    toggle.focus();
  }
});

// Keep a normal high resolution image for each resting view. Decode the shorter
// sequences on approach and blend the two adjacent poses during camera motion.
function makeScene(section) {
  const figure = section.querySelector('figure');
  const poster = figure.querySelector('img');
  const frames = [poster];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 576;
  canvas.hidden = true;
  const ctx = canvas.getContext('2d');
  figure.append(canvas);

  function prepare() {
    if (!ctx || reduced.matches || navigator.connection?.saveData || frames.length > 1) return;
    for (let i = 1; i <= 10; i++) {
      const frame = new Image();
      frame.decoding = 'async';
      frame.fetchPriority = 'low';
      frame.onload = update;
      frame.src = poster.src.replace('-0.webp', '-' + i + '.webp');
      frames.push(frame);
    }
  }

  let previous = 0;
  function paint(progress) {
    const pose = progress * 10;
    const low = Math.floor(pose);
    const high = Math.ceil(pose);
    const drawable = pose && frames[low]?.naturalWidth && frames[high]?.naturalWidth;
    if (!drawable) {
      if (previous) {
        canvas.hidden = true;
        poster.style.visibility = '';
        previous = 0;
      }
      return;
    }
    if (pose === previous) return;
    previous = pose;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'lighter';
    // Keep poses crisp near frame boundaries.
    const blend = ease((pose - low - .26) / .48);
    ctx.globalAlpha = 1 - blend;
    ctx.drawImage(frames[low], 0, 0, canvas.width, canvas.height);
    if (high !== low) {
      ctx.globalAlpha = blend;
      ctx.drawImage(frames[high], 0, 0, canvas.width, canvas.height);
    }
    canvas.hidden = false;
    poster.style.visibility = 'hidden';
  }
  return { section, figure, copy: section.querySelector('.copy'), prepare, paint };
}

const scenes = sections.map(makeScene);
const stacked = matchMedia('(max-width:760px) and (orientation:portrait), (max-aspect-ratio:4/5)');
const last = scenes.length - 1;
let active = -1;
let pending = false;
function update() {
  if (!pending) requestAnimationFrame(draw);
  pending = true;
}

function draw() {
  pending = false;
  const height = innerHeight;
  const rects = sections.map(section => section.getBoundingClientRect());
  let current = 0;
  for (let i = 1; i <= last; i++) if (rects[i].top <= height / 2) current = i;
  if (current !== active) {
    active = current;
    $('output b').textContent = String(active + 1).padStart(2, '0');
    $('#hint').href = '#' + sections[active === last ? 0 : active + 1].id;
    $('#hint span').textContent = active === last ? 'Back to top' : 'Scroll to explore';
    $('#hint svg').style.rotate = active === last ? '-90deg' : '';
    document.querySelectorAll('header a[href^="#"]').forEach(a => {
      if (a.hash === '#' + sections[active].id) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  }

  const index = Math.max(0, rects[active].top > 0 ? active - 1 : active);
  const fraction = clamp(-rects[index].top / rects[index].height);
  const from = sections[index].dataset.bg;
  const to = sections[Math.min(last, index + 1)].dataset.bg;
  const base = reduced.matches ? sections[active].dataset.bg :
    'color-mix(in srgb,' + from + ',' + to + ' ' + ease(fraction)*100 + '%)';
  document.body.style.setProperty('--base', base);
  $('output').style.setProperty('--progress', (1 + index + fraction) * 100 / scenes.length + '%');

  scenes.forEach(({section, figure, copy, prepare, paint}, i) => {
    const rect = rects[i];
    if (Math.abs(active - i) < 2) prepare();
    if (reduced.matches || rect.height > height + 2 || rect.top >= height || rect.bottom <= 0) {
      figure.style.transform = copy.style.transform = '';
      figure.style.opacity = copy.style.opacity = '';
      paint(0);
      return;
    }
    const distance = rect.top / rect.height;
    const amount = Math.abs(distance);
    const travel = ease((amount - .10) / .70);
    const arc = Math.sign(distance) * travel;
    const x = arc * innerWidth * (stacked.matches ? .40 : .095);
    const y = -rect.top + arc * height * (stacked.matches ? .045 : .30);
    const zoom = 1 + .095 * Math.sin(Math.PI * travel) - .81 * travel;
    figure.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + zoom + ')';
    figure.style.opacity = 1 - ease((amount - .43) / .29);
    copy.style.transform = 'translateY(' + (-rect.top * .84) + 'px)';
    copy.style.opacity = 1 - ease(i === active ? (amount - .33) / .24 : 1);
    paint(Math.max(ease(amount / .57), scenes[i].preview || 0));
  });
}
// Play the complete movement independently of scroll speed. Native vertical
// touch scrolling wins over a drag, including when it starts on the object.
for (const scene of scenes) {
  const {figure} = scene;
  if (navigator.connection?.saveData) continue;
  const control = document.createElement('button');
  control.className = 'inspect';
  control.setAttribute('aria-label', 'Animate ' + figure.querySelector('img').alt);
  control.title = 'Drag or tap to animate';
  figure.append(control);
  let start, animation, dragged;
  function reset() {
    cancelAnimationFrame(animation);
    scene.preview = 0;
    update();
  }
  function play(from) {
    const begin = performance.now();
    const duration = from ? 480 : 1900;
    function frame(time) {
      const t = clamp((time - begin) / duration);
      if (t === 1 || reduced.matches || scene !== scenes[active]) return reset();
      scene.preview = from ? from * (1 - ease(t)) : ease(Math.min(t, 1 - t) * 2.4);
      update();
      animation = requestAnimationFrame(frame);
    }
    animation = requestAnimationFrame(frame);
  }
  control.onpointerdown = e => {
    reset();
    start = e.clientX;
    dragged = false;
    control.setPointerCapture(e.pointerId);
  };
  control.onpointermove = e => {
    if (start == null) return;
    const dx = Math.abs(e.clientX - start);
    if (dx > 5) dragged = true;
    if (dragged) {
      scene.preview = clamp(dx / (control.clientWidth * .42));
      update();
    }
  };
  control.onpointerup = () => {
    start = null;
    if (dragged) play(scene.preview);
  };
  control.onpointercancel = () => { start = null; reset(); };
  control.onclick = e => {
    if (e.detail && dragged) return;
    reset();
    play(0);
  };
}
$('#prev').onclick = () => sections[active === 0 ? last : active - 1].scrollIntoView();
$('#next').onclick = () => sections[active === last ? 0 : active + 1].scrollIntoView();
addEventListener('scroll', update, {passive:true});
addEventListener('resize', update);
reduced.addEventListener('change', update);
// A wheel notch is shorter than a viewport. Keep native scrolling while
// the wheel moves, then complete a deliberate step after the gesture ends.
const fine = matchMedia('(pointer:fine)');
let settleTimer;
let origin;
function cancelSettle() {
  clearTimeout(settleTimer);
  origin = undefined;
}
addEventListener('wheel', event => {
  if (dialog.open || reduced.matches || !fine.matches || event.ctrlKey || !event.deltaY) return;
  if (origin === undefined) origin = active;
  clearTimeout(settleTimer);
  settleTimer = setTimeout(() => {
    const start = origin;
    cancelSettle();
    if (dialog.open || reduced.matches || sections[active].offsetHeight > innerHeight + 1) return;
    const moved = scrollY - sections[start].offsetTop;
    const step = Math.abs(moved) > 40 ? Math.sign(moved) : 0;
    const next = active === start ? Math.min(last, Math.max(0, start + step)) : active;
    sections[next].scrollIntoView();
  }, 145);
}, {passive:true});
addEventListener('pointerdown', cancelSettle);
addEventListener('keydown', cancelSettle);
document.fonts.ready.then(update);
draw();

for (const el of document.querySelectorAll('.kicker:not(:has(svg))')) {
  el.prepend($('#home .kicker svg').cloneNode(true));
}
for (const button of document.querySelectorAll('button[data-panel]')) {
  button.append($('header .diagonal').cloneNode(true));
}

// Read the shared content without executing scripts or loading the dark page's media.
let source;
async function portfolio() {
  if (!source) {
    const response = await fetch('../index.html');
    if (!response.ok) throw new Error('Portfolio unavailable');
    const template = document.createElement('template');
    template.innerHTML = await response.text();
    source = template.content;
  }
  return source;
}

const panels = {
  skills: ['Skills & tools', '#skills article, #tools .sphere'],
  ai: ['AI work', '#ai article, #ai .badges'],
  work: ['Projects', '#work .project'],
  fleet: ['Fleet tracking', '#work .project:has(img[src$="vehicle-tracking.jpg"])'],
  agentix: ['Inside Agentix', '#agentix article'],
  journey: ['Work history', '#journey .job'],
  message: ['Write an email']
};

const content = $('#content');
let request = 0;
async function openPanel(name) {
  const id = ++request;
  const [title, selector] = panels[name];
  $('#title').textContent = title;
  content.textContent = 'Loading…';
  dialog.showModal();
  dialog.scrollTop = 0;
  if (name === 'message') {
    content.replaceChildren($('#contact-form').content.cloneNode(true));
    content.querySelector('form').onsubmit = e => {
      e.preventDefault();
      const data = new FormData(e.target);
      const body = data.get('message') + '\n\n' + data.get('name');
      location.href = $('#contact a').href + '?subject=' +
        encodeURIComponent(data.get('subject') || 'Portfolio enquiry') + '&body=' + encodeURIComponent(body);
    };
    return;
  }
  try {
    const original = await portfolio();
    if (id !== request) return;
    const nodes = [...original.querySelectorAll(selector)];
    if (!nodes.length) throw new Error('Section unavailable');
    const fragment = document.createDocumentFragment();
    for (const node of nodes) {
      const item = node.cloneNode(true);
      for (const img of item.querySelectorAll('img')) img.src = '../' + img.getAttribute('src');
      if (item.classList.contains('sphere')) {
        const details = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = item.getAttribute('aria-label');
        item.hidden = false;
        details.append(summary, item);
        fragment.append(details);
      } else fragment.append(item);
    }
    if (name === 'work') $('#title').textContent = nodes.length + ' projects';
    content.replaceChildren(fragment);
  } catch {
    const link = document.createElement('a');
    link.href = '../#' + (name === 'fleet' ? 'work' : name);
    link.textContent = 'Open this section in the original portfolio';
    content.replaceChildren(link);
  }
}
for (const button of document.querySelectorAll('[data-panel]')) {
  button.onclick = () => openPanel(button.dataset.panel);
}
$('#close').onclick = () => dialog.close();
dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
