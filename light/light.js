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
  canvas.width = canvas.height = Math.min(512, innerWidth);
  canvas.hidden = true;
  const ctx = canvas.getContext('2d');
  figure.append(canvas);

  function prepare(explicit = false) {
    if (!ctx || reduced.matches || (!explicit && navigator.connection?.saveData) || frames.length > 1) return;
    for (let i = 1; i <= 10; i++) {
      const frame = new Image();
      frame.decoding = 'async';
      frame.fetchPriority = 'low';
      frame.onload = async () => {
        try {
          await frame.decode();
          frame.decoded = true;
          if (awaitingPose) update();
        } catch { /* The still is always available as a fallback. */ }
      };
      frame.src = poster.src.replace('-0.webp', '-' + i + '.webp');
      frames.push(frame);
    }
  }

  let previous = 0;
  let awaitingPose = false;
  function paint(progress, fullSize = false) {
    const pose = progress * 10;
    if (section.id === 'contact' && pose) {
      const size = fullSize && pose === 10 && frames[10]?.decoded ? frames[10].naturalWidth : Math.min(512, innerWidth);
      if (canvas.width !== size) {
        canvas.width = canvas.height = size;
        previous = 0;
      }
    }
    const low = Math.floor(pose);
    const high = Math.ceil(pose);
    const drawable = pose && (low === 0 ? poster.naturalWidth : frames[low]?.decoded) && frames[high]?.decoded;
    awaitingPose = pose > 0 && !drawable;
    if (awaitingPose) return;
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
    const blend = pose - low;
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
let journey = null;
const wash = $('#wash');
const progressBar = $('output');
const navLinks = document.querySelectorAll('header a[href^="#"]');
function update() {
  if (!pending) requestAnimationFrame(draw);
  pending = true;
}

function selectSection(index) {
  if (index === active) return;
  active = index;
  if (active !== last && !$('#call-panel').hidden) closePhone(false);
  $('output b').textContent = String(index + 1).padStart(2, '0');
  $('#hint').href = '#' + sections[index === last ? 0 : index + 1].id;
  $('#hint span').textContent = index === last ? 'Back to top' : 'Scroll to explore';
  $('#hint svg').style.rotate = index === last ? '-90deg' : '';
  for (const link of navLinks) {
    if (link.hash === '#' + sections[index].id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

// Geometry only changes at layout time. Keep scroll frames free of layout reads.
let positions = [];
let viewport = 0;
function measure() {
  viewport = innerHeight;
  positions = sections.map(el => ({top: el.offsetTop, height: el.offsetHeight}));
  update();
}

function draw(now) {
  pending = false;
  if (journey) advance(now);
  const y = scrollY;
  let from = 0;
  while (from < last && positions[from + 1].top <= y) from++;
  let to = Math.min(last, from + 1);
  // A distant navigation link is one transition, without scrubbing the
  // models, text and downloads of every section between the two endpoints.
  if (journey?.direct) {
    from = Math.min(journey.from, journey.to);
    to = Math.max(journey.from, journey.to);
  }
  const span = positions[to].top - positions[from].top;
  const fraction = span ? clamp((y - positions[from].top) / span) : 0;
  selectSection(fraction < .5 ? from : to);
  const base = sections[reduced.matches ? active : from].dataset.bg;
  if (document.body.style.getPropertyValue('--base') !== base) {
    document.body.style.setProperty('--base', base);
  }
  wash.style.backgroundColor = sections[to].dataset.bg;
  wash.style.opacity = reduced.matches ? 0 : ease(fraction);
  progressBar.style.setProperty('--progress', (from + 1 + fraction * (to - from)) / scenes.length);

  scenes.forEach((scene, i) => {
    const {section, figure, copy, prepare, paint} = scene;
    const skip = i > from && i < to;
    if (scene.hiddenByJump !== skip) {
      section.style.visibility = skip ? 'hidden' : '';
      scene.hiddenByJump = skip;
    }
    const distance = i === from ? -fraction : i === to ? 1 - fraction : 1;
    const amount = Math.abs(distance);
    const moving = amount > 0 && amount < 1;
    if (reduced.matches || positions[i].height > viewport + 2 || !moving) {
      if (scene.moving) {
        section.classList.remove('moving');
        figure.style.transform = copy.style.transform = '';
        figure.style.opacity = copy.style.opacity = '';
        scene.moving = false;
      }
      paint(!reduced.matches && i === active ? scene.preview || 0 : 0, true);
      return;
    }
    if (!scene.moving) {
      scene.moving = true;
      scene.usePoses = undefined;
      section.classList.add('moving');
      prepare();
    }
    const travel = ease(amount);
    const arc = Math.sign(distance) * travel;
    const x = arc * innerWidth * (stacked.matches ? .47 : .12);
    const shift = arc * viewport * (stacked.matches ? .06 : .39);
    const offset = y - positions[i].top;
    const zoom = 1 - .66 * travel;
    figure.style.transform = 'translate3d(' + x + 'px,' + (offset + shift) + 'px,0) scale(' + zoom + ')';
    figure.style.opacity = 1 - ease((amount - .30) / .42);
    copy.style.transform = 'translate3d(0,' + (offset + distance * viewport * .18) + 'px,0)';
    copy.style.opacity = 1 - ease((amount - .18) / .32);
    // If the connection can't keep up, move the still for this pass.
    // Switching from the poster to a late pose mid-turn creates a jump.
    if (scene.usePoses === undefined && amount > .08 && amount < .68) {
      scene.usePoses = scene.frames.length === 11 && scene.frames.every((f, n) => !n || f.decoded);
    }
    const turn = scene.usePoses && amount < .72 ? ease((amount - .08) / .64) : 0;
    paint(Math.max(turn, scene.preview || 0));
  });
}
const modelLinks = {
  home: ['Meet Althaf', () => navigate(1)],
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
let settleTimer, gestureStart;
function stopTravel(keepGesture = false) {
  if (keepGesture !== true) gestureStart = undefined;
  clearTimeout(settleTimer);
  if (!journey) return;
  journey = null;
  document.documentElement.classList.remove('travelling');
  update();
}
function navigate(index) {
  stopTravel();
  const target = positions[index].top;
  const delta = target - scrollY;
  if (reduced.matches || Math.abs(delta) < 2 || positions[active].height > viewport + 2) {
    scrollTo({top:target, behavior:'instant'});
    return;
  }
  // Prioritize the destination's still over either animation.
  scenes[index].frames[0].loading = 'eager';
  scenes[active].prepare();
  scenes[index].prepare();
  document.documentElement.classList.add('travelling');
  const duration = 720 * Math.min(1, Math.sqrt(Math.abs(delta) / viewport));
  journey = {from:active, to:index, start:scrollY, delta, duration, time:performance.now(),
    direct: Math.abs(index - active) > 1};
  update();
}

function advance(now) {
  const {start, delta, duration, time} = journey;
  const t = clamp((now - time) / duration);
  scrollTo({top:start + delta * ease(t), behavior:'instant'});
  if (t === 1) stopTravel();
  else update();
}

$('#prev').onclick = () => navigate(active === 0 ? last : active - 1);
$('#next').onclick = () => navigate(active === last ? 0 : active + 1);
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const index = sections.findIndex(section => '#' + section.id === link.hash);
  if (index < 0) return;
  event.preventDefault();
  if (location.hash !== link.hash) history.pushState(null, '', link.hash);
  navigate(index);
});
addEventListener('popstate', stopTravel);
addEventListener('pointerdown', event => {
  if (event.pointerType === 'touch' || event.clientX >= document.documentElement.clientWidth) stopTravel();
});
addEventListener('keydown', event => {
  if (!dialog.open && ['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].includes(event.key)) stopTravel();
});
addEventListener('touchstart', () => {
  if (!dialog.open) scenes[active]?.prepare();
}, {passive:true});
addEventListener('scroll', update, {passive:true});
addEventListener('resize', () => { stopTravel(); measure(); });
reduced.addEventListener('change', () => { stopTravel(); update(); });

// A mouse notch can launch a single smooth move immediately. Leave small
// continuous trackpad events native and settle only after momentum stops.
const fine = matchMedia('(pointer:fine)');
addEventListener('wheel', event => {
  if (dialog.open || reduced.matches || !fine.matches || event.ctrlKey || !event.deltaY ||
      Math.abs(event.deltaX) > Math.abs(event.deltaY) || positions[active].height > viewport + 2) return;
  const direction = Math.sign(event.deltaY);
  const notch = event.deltaMode !== 0 || Math.abs(event.deltaY) >= 60;
  const aligned = Math.abs(scrollY - positions[active].top) < 2;
  if (notch && event.cancelable && (journey || aligned)) {
    event.preventDefault();
    if (journey && Math.sign(journey.delta) === direction) return;
    const target = journey && journey.from !== journey.to ? journey.from : active + direction;
    navigate(Math.max(0, Math.min(last, target)));
    return;
  }
  stopTravel(true);
  gestureStart ??= active;
  settleTimer = setTimeout(() => {
    const start = gestureStart;
    gestureStart = undefined;
    if (dialog.open || reduced.matches) return;
    const moved = scrollY - positions[start].top;
    const step = Math.abs(moved) > 40 ? Math.sign(moved) : 0;
    const target = active === start ? start + step : active;
    navigate(Math.max(0, Math.min(last, target)));
  }, 90);
}, {passive:false});

measure();
selectSection(0);
const sizes = new ResizeObserver(measure);
sections.forEach(section => sizes.observe(section));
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
    if (phone.frames[10]) phone.frames[10].decoded = true;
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
        phone.paint(1, true);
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
