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

  function prepare(explicit = false) {
    if (!ctx || reduced.matches || (!explicit && navigator.connection?.saveData) || frames.length > 1) return;
    for (let i = 1; i <= 10; i++) {
      const frame = new Image();
      frame.decoding = 'async';
      frame.fetchPriority = 'low';
      frame.onload = () => {
        if (awaitingPose) update();
      };
      frame.src = poster.src.replace('-0.webp', '-' + i + '.webp');
      frames.push(frame);
    }
  }

  let previous = 0;
  let awaitingPose = false;
  function paint(progress) {
    const pose = progress * 10;
    if (section.id === 'contact' && pose === 10 && frames[10]?.naturalWidth && canvas.width !== frames[10].naturalWidth) {
      canvas.width = canvas.height = frames[10].naturalWidth;
      previous = 0;
    }
    const low = Math.floor(pose);
    const high = Math.ceil(pose);
    const drawable = pose && frames[low]?.naturalWidth && frames[high]?.naturalWidth;
    awaitingPose = pose > 0 && !drawable;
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
  return { section, figure, copy: section.querySelector('.copy'), prepare, paint, frames };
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
    if (active !== last && !$('#call-panel').hidden) closePhone(false);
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

    if (reduced.matches || rect.height > height + 2 || rect.top >= height || rect.bottom <= 0) {
      if (!figure.style.transform) return;
      figure.style.transform = copy.style.transform = '';
      figure.style.opacity = copy.style.opacity = '';
      paint(0);
      return;
    }
    const distance = rect.top / rect.height;
    const amount = Math.abs(distance);
    // Keep resting views still until a gesture. A scroll can expose two
    // scenes at once, so also start the incoming frames at the leading edge.
    if (amount > .001) prepare();
    const travel = ease((amount - .10) / .70);
    const arc = Math.sign(distance) * travel;
    const x = arc * innerWidth * (stacked.matches ? .40 : .095);
    const y = -rect.top + arc * height * (stacked.matches ? .045 : .30);
    const zoom = 1 + .095 * Math.sin(Math.PI * travel) - .81 * travel;
    figure.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + zoom + ')';
    figure.style.opacity = 1 - ease((amount - .43) / .29);
    copy.style.transform = 'translateY(' + (-rect.top * .84) + 'px)';
    copy.style.opacity = 1 - ease(i === active ? (amount - .33) / .24 : 1);
    paint(amount > .72 ? 0 : Math.max(ease(amount / .57), scenes[i].preview || 0));
  });
}
const modelLinks = {
  home: ['Meet Althaf', () => $('#about').scrollIntoView()],
  about: ['Explore skills', () => openPanel('skills')],
  agentix: ['Unpack Agentix', () => openPanel('agentix')],
  work: ['See projects', () => openPanel('work')],
  journey: ['Read my story', () => openPanel('journey')],
  contact: ['Dial my number', dialPhone]
};

// A tap follows the object's link. Dragging only previews its motion. Native vertical
// touch scrolling wins over a drag, including when it starts on the object.
for (const scene of scenes) {
  const {figure} = scene;
  const [label, action] = modelLinks[scene.section.id];
  const control = document.createElement('button');
  control.className = 'inspect';
  const cue = document.createElement('span');
  cue.className = 'cue';
  cue.append(label, $('header .diagonal').cloneNode(true));
  control.append(cue);
  control.title = label + ' · Drag to turn';
  figure.append(control);
  let start, animation, dragged;
  function reset() {
    cancelAnimationFrame(animation);
    scene.preview = 0;
    update();
  }
  function play(from) {
    const begin = performance.now();
    const duration = from ? 480 : 820;
    function frame(time) {
      const t = clamp((time - begin) / duration);
      if (reduced.matches || scene !== scenes[active]) return reset();
      if (t === 1) {
        if (!from && !dialog.open) action();
        return reset();
      }
      scene.preview = from ? from * (1 - ease(t)) : ease(Math.min(t, 1 - t) * 2);
      update();
      animation = requestAnimationFrame(frame);
    }
    animation = requestAnimationFrame(frame);
  }
  control.onfocus = () => scene.prepare();
  control.onpointerdown = e => {
    scene.prepare();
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
    if (dragged && scene.preview) play(scene.preview);
  };
  control.onpointercancel = () => { start = null; reset(); };
  control.onclick = e => {
    if (e.detail && dragged) return;
    reset();
    if (scene.section.id === 'contact' || reduced.matches || navigator.connection?.saveData) action();
    else {
      scene.prepare();
      play(0);
    }
  };
}
$('#prev').onclick = () => sections[active === 0 ? last : active - 1].scrollIntoView();
$('#next').onclick = () => sections[active === last ? 0 : active + 1].scrollIntoView();
// Warm the first moving frames on input, keeping the initial request
// budget for the page, the font and the still images.
function warmTransition(direction) {
  scenes[active]?.prepare();
  scenes[active + direction]?.prepare();
}
addEventListener('touchstart', () => {
  if (!dialog.open) warmTransition(active === last ? -1 : 1);
}, {passive:true});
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
  warmTransition(Math.sign(event.deltaY));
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

// The final Blender pose is square to the camera. The dial is centred at
// (560, 671) on the 1120px render. Keep the hub and metal finger stop fixed.
const phone = scenes.find(scene => scene.section.id === 'contact');
const trigger = phone.figure.querySelector('.inspect');
const callPanel = $('#call-panel');
const number = $('#contact-info a[href^="tel:"]');
const digits = number.href.replace(/\D/g, '');
const formatted = '+' + digits.slice(0, 2) + ' ' + digits.slice(2, 7) + ' ' + digits.slice(7);
const call = $('#call');
call.href = number.href;
call.setAttribute('aria-label', 'Call Althaf on ' + formatted);
const overlay = document.createElement('a');
overlay.tabIndex = -1;
overlay.className = 'dial-overlay';
overlay.setAttribute('aria-label', call.getAttribute('aria-label'));
overlay.innerHTML = '<div class="dial"><div class="wheel"></div><b class="hub"></b></div>';
phone.figure.append(overlay);
const wheel = overlay.querySelector('.wheel');
const hub = overlay.querySelector('.hub');
for (let i = 0; i < 10; i++) {
  const hole = document.createElement('span');
  const angle = -(37 + i * 30) * Math.PI / 180;
  hole.textContent = (i + 1) % 10;
  hole.style.left = 50 + 38 * Math.cos(angle) + '%';
  hole.style.top = 50 + 38 * Math.sin(angle) + '%';
  wheel.append(hole);
}
let dialFrame;
let run = 0;
function showDigits(count) {
  let n = 0;
  let length = 0;
  while (length < formatted.length && (n < count || !/\d/.test(formatted[length]))) {
    if (/\d/.test(formatted[length])) n++;
    length++;
  }
  $('#entered').textContent = formatted.slice(0, length);
  $('#pending').textContent = formatted.slice(length).replace(/\d/g, '·');
}
function readyToCall() {
  run++;
  cancelAnimationFrame(dialFrame);
  showDigits(digits.length);
  wheel.style.transform = '';
  hub.textContent = 'CALL';
  overlay.href = call.href;
  for (const hole of wheel.children) hole.classList.remove('lit');
  $('#call-panel .kicker span').textContent = 'Ready to call';
  call.hidden = false;
  if (document.activeElement === $('#skip')) call.focus({preventScroll:true});
  $('#skip').hidden = true;
  if (reduced.matches || phone.preview !== 1) {
    phone.preview = 0;
    overlay.hidden = true;
    update();
  }
}
function closePhone(restoreFocus = true) {
  run++;
  cancelAnimationFrame(dialFrame);
  phone.preview = 0;
  overlay.hidden = true;
  trigger.hidden = false;
  $('#contact-info').inert = false;
  callPanel.hidden = true;
  if (restoreFocus) trigger.focus({preventScroll:true});
  update();
}

async function dialPhone() {
  const token = ++run;
  $('#contact-info').inert = true;
  callPanel.hidden = false;
  trigger.hidden = true;
  overlay.removeAttribute('href');
  call.hidden = true;
  $('#skip').hidden = false;
  $('#skip').focus({preventScroll:true});
  $('#call-panel .kicker span').textContent = 'Dialling Althaf';
  showDigits(0);
  if (reduced.matches) return readyToCall();
  phone.prepare(true);
  try {
    await phone.frames[10]?.decode();
  } catch {
    if (token === run) readyToCall();
    return;
  }
  if (token !== run) return;
  if (!phone.frames[10]) return readyToCall();
  const start = performance.now();
  let index = 0;
  let since = start + 760;
  function tick(now) {
    if (token !== run) return;
    if (now < since && index === 0) {
      phone.preview = ease((now - start) / 760);
      update();
    } else {
      if (overlay.hidden) {
        phone.preview = 1;
        phone.paint(1);
        overlay.hidden = false;
      }
      const digit = Number(digits[index]);
      // Zero is the longest stroke. The selected hole travels clockwise to
      // the finger stop and springs back before the next digit starts.
      const steps = digit || 10;
      const travel = 155 + 19 * steps;
      const t = (now - since) / travel;
      const hole = wheel.children[steps - 1];
      if (!hole.classList.contains('lit')) {
        hole.classList.add('lit');
        hub.textContent = digit;
      }
      const rotation = (7 + 30 * steps) * (t < 1 ? ease(t) : 1 - ease(t - 1));
      wheel.style.transform = 'rotate(' + rotation + 'deg)';
      if (t >= 2.26) {
        hole.classList.remove('lit');
        showDigits(++index);
        if (index === digits.length) return readyToCall();
        since = now;
      }
    }
    dialFrame = requestAnimationFrame(tick);
  }
  dialFrame = requestAnimationFrame(tick);
}
overlay.hidden = true;
$('#skip').onclick = readyToCall;
$('#cancel').onclick = () => closePhone();
document.addEventListener('keydown', e => {
  if (!callPanel.hidden && e.key === 'Escape') closePhone();
});
reduced.addEventListener('change', () => {
  if (reduced.matches && !callPanel.hidden) readyToCall();
});
