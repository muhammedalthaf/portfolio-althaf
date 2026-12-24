// One animated scene per skill group, drawn on a 640 x 460 stage. t is seconds since the scene came forward.
const C = { cyan: '#35d6ff', violet: '#8f6bff', pink: '#ff5fb8', green: '#3dffa8', amber: '#ffc46b', white: '#eef0ff', dim: '#8d92b8', panel: '#141230', line: '#ffffff22' };
const clamp = (v) => Math.max(0, Math.min(1, v));
const ease = (v) => 1 - (1 - clamp(v)) ** 3;
const loop = (t, len) => t % len;

function box(c, x, y, w, h, r = 12, fill = C.panel, stroke = C.line) {
  c.beginPath(); c.roundRect(x, y, w, h, r);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.5; c.stroke(); }
}
function label(c, s, x, y, color = C.white, size = 14, align = 'left', weight = 600, mono = false) {
  c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle';
  c.font = `${weight} ${size}px ${mono ? 'ui-monospace, Menlo, monospace' : 'Inter, system-ui, sans-serif'}`;
  c.fillText(s, x, y);
}
function dot(c, x, y, r, color, glow = 12) {
  c.shadowColor = color; c.shadowBlur = glow; c.fillStyle = color;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.shadowBlur = 0;
}
function wire(c, a, b, color = C.line) {
  c.strokeStyle = color; c.lineWidth = 2; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke();
}
const along = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

// 1. Frontend: a clean interface builds itself, then someone uses it
function frontend(c, t) {
  t = loop(t, 9);
  const pop = (start, draw) => {
    const k = ease((t - start) / 0.6);
    if (!k) return;
    c.save(); c.globalAlpha = k; c.translate(0, (1 - k) * 30); draw(k); c.restore();
  };
  pop(0, () => { box(c, 30, 30, 580, 400, 18, '#0f0d26'); [C.pink, C.amber, C.green].forEach((m, i) => dot(c, 54 + i * 18, 52, 5, m, 0)); box(c, 140, 42, 340, 20, 10, '#ffffff0d', null); label(c, 'app.yourproduct.com', 310, 52, C.dim, 11, 'center'); });
  pop(0.4, () => { box(c, 46, 78, 110, 336, 12); ['Overview', 'Orders', 'Clients', 'Reports', 'Settings'].forEach((s, i) => { if (i === (t > 6 ? 1 : 0)) box(c, 56, 92 + i * 36, 90, 28, 8, C.violet, null); label(c, s, 68, 106 + i * 36, C.white, 12); }); });
  [['Revenue', '48.2k', C.cyan], ['Active users', '1,284', C.violet], ['Uptime', '99.9%', C.green]].forEach(([n, v, m], i) =>
    pop(0.8 + i * 0.2, () => { box(c, 170 + i * 142, 78, 132, 78); label(c, n, 184 + i * 142, 100, C.dim, 11); label(c, v, 184 + i * 142, 130, m, 24, 'left', 800); }));
  pop(1.6, () => { box(c, 170, 170, 276, 244); label(c, 'This week', 186, 192, C.dim, 11); [0.45, 0.7, 0.55, 0.9, 0.65, 0.8, 1].forEach((h, i) => { const k = ease((t - 2 - i * 0.12) / 0.8); box(c, 190 + i * 35, 394 - 170 * h * k, 20, 170 * h * k + 1, 6, i % 2 ? C.violet : C.cyan, null); }); });
  pop(2.2, () => { box(c, 458, 170, 136, 244); for (let i = 0; i < 4; i++) { dot(c, 478, 196 + i * 38, 9, [C.pink, C.cyan, C.amber, C.green][i], 0); box(c, 494, 190 + i * 38, 84, 6, 3, '#ffffff44', null); box(c, 494, 201 + i * 38, 56, 5, 3, '#ffffff22', null); } const pressed = t > 5.6 && t < 6; box(c, 470, pressed ? 360 : 357, 112, 36, 18, pressed ? C.cyan : C.violet, null); label(c, 'New order', 526, pressed ? 378 : 375, C.white, 12, 'center'); });
  if (t > 4) { const [x, y] = along([300, 300], [540, 376], ease((t - 4) / 1.4)); c.fillStyle = C.white; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 4, y + 22); c.lineTo(x + 10, y + 15); c.lineTo(x + 19, y + 14); c.fill(); }
  if (t > 6.1) pop(6.1, () => { box(c, 372, 100, 218, 44, 12, '#123b33', C.green); label(c, '✓ Order created', 392, 122, C.green, 13); });
}

// 2. Backend: logic gets written, then the request runs through it
function backend(c, t) {
  t = loop(t, 10);
  box(c, 24, 20, 592, 244, 16, '#0b0a1f');
  label(c, 'orders/service.py', 44, 42, C.dim, 12, 'left', 600, true);
  const code = [['@router.post("/orders")', C.pink], ['async def create(order: Order, user: User):', C.cyan], ['    require(user, "orders:write")', C.white], ['    async with db.transaction():', C.violet], ['        total = price(order.items)', C.white], ['        saved = await repo.save(order, total)', C.white], ['        await queue.publish("order.created", saved)', C.green], ['    return saved', C.amber]];
  let chars = Math.floor(t * 62);
  code.forEach(([s, m], i) => {
    if (chars <= 0) return;
    const shown = s.slice(0, chars); chars -= s.length;
    label(c, shown + (chars < 0 ? '▌' : ''), 44, 72 + i * 24, m, 14, 'left', 500, true);
  });
  const nodes = ['Request', 'Auth', 'Validate', 'Service', 'Queue', '201'];
  const step = (t - 5) / 0.65;
  nodes.forEach((n, i) => {
    const x = 26 + i * 102, on = step >= i;
    if (i) wire(c, [x - 18, 322], [x, 322], on ? C.green : C.line);
    box(c, x, 298, 84, 48, 12, on ? '#163a35' : C.panel, on ? C.green : C.line);
    label(c, n, x + 42, 322, on ? C.green : C.dim, 13, 'center');
  });
  if (step > 0 && step < 5) dot(c, 68 + step * 102, 322, 7, C.cyan, 18);
  ['✓ token verified', '✓ 3 items priced', '✓ row saved in 12 ms', '✓ order.created published'].forEach((s, i) => { if (step > i + 1) label(c, s, 44 + (i % 2) * 230, 384 + Math.floor(i / 2) * 30, C.green, 13, 'left', 600, true); });
}

// 3. DevOps and cloud: traffic, cache, parallel workers, containers scaling with load
function devops(c, t) {
  const users = [40, 120, 200].map((y) => [50, y + 40]), lb = [178, 160], cache = [300, 62];
  const workers = [0, 1, 2, 3].map((i) => [430, 60 + i * 68]), store = [570, 160];
  const load = 0.5 + 0.5 * Math.sin(t * 0.7), up = 2 + Math.round(load * 2);
  users.forEach((u) => wire(c, u, lb));
  workers.forEach((w, i) => { wire(c, lb, w, i < up ? C.line : '#ffffff0a'); wire(c, w, store, i < up ? C.line : '#ffffff0a'); });
  wire(c, lb, cache);
  users.forEach((u, i) => { dot(c, ...u, 13, C.violet); label(c, 'user', u[0], u[1] + 26, C.dim, 11, 'center'); for (let k = 0; k < 3; k++) dot(c, ...along(u, lb, (t * 0.8 + k / 3 + i * 0.17) % 1), 4, C.cyan); });
  box(c, lb[0] - 36, lb[1] - 28, 72, 56, 14, '#1d1850', C.cyan); label(c, 'Load', lb[0], lb[1] - 8, C.white, 12, 'center'); label(c, 'balancer', lb[0], lb[1] + 9, C.white, 11, 'center');
  const hit = Math.floor(t * 1.3) % 3 !== 0;
  dot(c, ...along(lb, cache, Math.abs(((t * 1.3) % 1) * 2 - 1)), 5, hit ? C.green : C.amber);
  box(c, cache[0] - 46, cache[1] - 24, 92, 48, 14, '#1d1850', hit ? C.green : C.amber); label(c, hit ? 'cache hit' : 'cache miss', cache[0], cache[1], hit ? C.green : C.amber, 12, 'center');
  workers.forEach((w, i) => {
    const on = i < up;
    box(c, w[0] - 42, w[1] - 24, 84, 48, 10, on ? '#14264a' : '#ffffff08', on ? C.cyan : C.line);
    label(c, on ? `pod-${i + 1}` : 'standby', w[0], w[1] - 8, on ? C.white : C.dim, 11, 'center');
    if (on) { box(c, w[0] - 30, w[1] + 6, 60, 6, 3, '#ffffff18', null); box(c, w[0] - 30, w[1] + 6, 60 * ((t * (0.5 + i * 0.13)) % 1), 6, 3, C.green, null); dot(c, ...along(lb, w, (t * 0.9 + i * 0.27) % 1), 5, C.pink); dot(c, ...along(w, store, (t * 0.9 + i * 0.4) % 1), 4, C.green); }
  });
  dot(c, ...store, 30, '#2b2470', 24); label(c, 'Storage', store[0], store[1], C.white, 11, 'center');
  box(c, 24, 318, 592, 118, 14); label(c, 'live throughput', 44, 340, C.dim, 11); label(c, `${up} pods running · ${Math.round(800 + load * 2400)} req/s`, 596, 340, C.green, 12, 'right');
  c.beginPath(); for (let x = 0; x <= 552; x += 6) { const v = 0.5 + 0.3 * Math.sin((x / 70 + t * 2)) * (0.5 + 0.5 * Math.sin(x / 190 + t * 0.7)); c.lineTo(44 + x, 420 - v * 62); }
  c.strokeStyle = C.cyan; c.lineWidth = 3; c.stroke();
}

// 4. Database and messaging: an event is published, queued, consumed and stored
function database(c, t) {
  const events = [['order.created', C.cyan], ['payment.paid', C.green], ['user.joined', C.pink], ['stock.low', C.amber]];
  label(c, 'Producers', 76, 30, C.dim, 12, 'center'); label(c, 'Event stream', 318, 30, C.dim, 12, 'center'); label(c, 'Consumers', 560, 30, C.dim, 12, 'center');
  ['API', 'Payments', 'Web'].forEach((n, i) => { box(c, 26, 56 + i * 62, 100, 44); label(c, n, 76, 78 + i * 62, C.white, 13, 'center'); wire(c, [126, 78 + i * 62], [176, 140]); });
  box(c, 176, 112, 284, 56, 28, '#1a1650', C.violet);
  for (let i = 0; i < 6; i++) {
    const k = ((t * 0.28 + i / 6) % 1), [name, color] = events[i % 4];
    box(c, 184 + k * 228, 124, 38, 32, 8, color, null);
    if (i === Math.floor(t * 0.9) % 6) label(c, name, 203 + k * 228, 184, color, 11, 'center', 600, true);
  }
  ['Billing', 'Email', 'Analytics'].forEach((n, i) => { const y = 78 + i * 62; wire(c, [460, 140], [510, y]); dot(c, ...along([460, 140], [510, y], (t * 0.8 + i / 3) % 1), 5, events[i][1]); box(c, 510, y - 22, 104, 44); label(c, n, 562, y, C.white, 13, 'center'); });
  box(c, 26, 244, 588, 192, 14, '#0b0a1f');
  ['id', 'event', 'amount', 'stored in'].forEach((h, i) => label(c, h, [48, 130, 340, 468][i], 268, C.dim, 12));
  const n = Math.floor(t * 1.1);
  for (let row = 0; row < 5; row++) {
    const id = n - row, k = row === 0 ? ease((t * 1.1) % 1 * 3) : 1;
    if (id < 0) continue;
    const [name, color] = events[id % 4], y = 298 + row * 29;
    c.globalAlpha = k * (1 - row * 0.15);
    if (!row) box(c, 36, y - 13, 568, 26, 8, '#35d6ff1c', null);
    label(c, `#${1040 + id}`, 48, y, C.white, 13, 'left', 500, true); label(c, name, 130, y, color, 13, 'left', 600, true);
    label(c, `${(id * 37 % 400) + 19}.00`, 340, y, C.white, 13, 'left', 500, true); label(c, ['PostgreSQL', 'MongoDB', 'Redis'][id % 3], 468, y, C.dim, 13);
    c.globalAlpha = 1;
  }
}

// 5. Mobile: the app walks around the world
function mobile(c, t) {
  const cx = 320, cy = 560, R = 300;
  const g = c.createRadialGradient(cx - 90, cy - 230, 30, cx, cy, R);
  g.addColorStop(0, '#2d3fa8'); g.addColorStop(1, '#0d0b30');
  c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#35d6ff55'; c.lineWidth = 2; c.stroke();
  c.save(); c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.clip();
  for (let i = 0; i < 260; i++) { const a = i * 2.39996 - t * 0.16, r = R * Math.sqrt((i + 0.5) / 260); const land = Math.sin(i * 0.37) + Math.sin(i * 0.11) > 0.2; dot(c, cx + Math.cos(a) * r, cy + Math.sin(a) * r, land ? 4 : 1.6, land ? '#3dffa877' : '#8f6bff66', 0); }
  c.restore();
  const cities = ['Dubai', 'Kerala', 'London', 'Sharjah', 'New York', 'Singapore'];
  cities.forEach((name, i) => {
    const a = -Math.PI / 2 + ((((i / cities.length) * Math.PI * 2 - t * 0.35) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
    if (y > 470) return;
    wire(c, [x, y], [x, y - 28], C.pink); dot(c, x, y - 32, 7, C.pink); label(c, name, x, y - 52, C.white, 13, 'center');
    if (Math.abs(x - cx) < 70) { c.strokeStyle = C.pink; c.globalAlpha = 1 - ((t * 1.5) % 1); c.beginPath(); c.arc(x, y - 32, 10 + ((t * 1.5) % 1) * 26, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1; }
  });
  // the walking phone
  const s = Math.sin(t * 6), bob = Math.abs(Math.cos(t * 6)) * 7, x = 320, y = 150 - bob;
  c.lineCap = 'round';
  const leg = (dir, m) => { const foot = [x + s * 30 * dir, 262 - Math.max(0, Math.cos(t * 6) * dir) * 16]; c.strokeStyle = m; c.lineWidth = 9; c.beginPath(); c.moveTo(x + dir * 14, y + 62); c.quadraticCurveTo(x + s * 26 * dir + 8, y + 90, ...foot); c.stroke(); box(c, foot[0] - 7, foot[1] - 5, 26, 12, 6, C.white, null); };
  leg(-1, '#5a4bb8'); leg(1, C.violet);
  const arm = (dir) => { c.strokeStyle = C.violet; c.lineWidth = 7; c.beginPath(); c.moveTo(x + dir * 44, y - 6); c.quadraticCurveTo(x + dir * 68, y + 14, x + dir * 62 - s * 16 * dir, y + 36); c.stroke(); dot(c, x + dir * 62 - s * 16 * dir, y + 36, 7, C.white, 0); };
  arm(-1); arm(1);
  c.shadowColor = C.cyan; c.shadowBlur = 26; box(c, x - 46, y - 80, 92, 146, 18, '#c9d0ff', null); c.shadowBlur = 0;
  box(c, x - 40, y - 74, 80, 134, 13, '#15123c', null); box(c, x - 16, y - 70, 32, 8, 4, '#000', null);
  const blink = t % 3 > 2.85;
  [-15, 15].forEach((dx) => (blink ? wire(c, [x + dx - 6, y - 28], [x + dx + 6, y - 28], C.cyan) : dot(c, x + dx, y - 28, 6, C.cyan)));
  c.strokeStyle = C.cyan; c.lineWidth = 3; c.beginPath(); c.arc(x, y - 14, 13, 0.2, Math.PI - 0.2); c.stroke();
  for (let i = 0; i < 6; i++) box(c, x - 32 + (i % 3) * 23, y + 14 + Math.floor(i / 3) * 21, 17, 17, 5, [C.pink, C.green, C.amber, C.cyan, C.violet, C.pink][i], null);
  label(c, 'iOS  ·  Android  ·  offline first', 320, 24, C.dim, 13, 'center');
}

// 6. AI and data: retrieval feeds the agents; a person approves their work
const me = new Image(); me.src = '/next/img/avatar.webp';
function ai(c, t) {
  const hub = [320, 248];
  const agents = [['Planner', 92, 88, C.cyan], ['Coder', 548, 88, C.violet], ['Reviewer', 566, 270, C.pink], ['Tester', 74, 270, C.amber]];
  const turn = Math.floor(t / 2.2) % 4, k = (t % 2.2) / 2.2, approved = k > 0.62;
  agents.forEach(([name, x, y, m], i) => {
    wire(c, [x, y], hub, i === turn ? m : C.line);
    if (i !== turn) dot(c, ...along([x, y], hub, (t * 0.35 + i * 0.25) % 1), 4, m);
    box(c, x - 58, y - 30, 116, 60, 16, '#1b1746', m);
    label(c, name, x, y - 8, C.white, 14, 'center'); label(c, i === turn ? (approved ? 'approved ✓' : 'needs approval') : 'working…', x, y + 13, i === turn ? (approved ? C.green : C.amber) : C.dim, 11, 'center');
  });
  const [, ax, ay, am] = agents[turn];
  if (k < 0.4) dot(c, ...along([ax, ay], hub, k / 0.4), 8, am, 22);
  if (approved) dot(c, ...along(hub, [ax, ay], (k - 0.62) / 0.38), 8, C.green, 22);
  dot(c, ...hub, 74, '#2a2068', 40);
  c.save(); c.beginPath(); c.arc(...hub, 70, 0, Math.PI * 2); c.clip();
  if (me.complete && me.naturalWidth) c.drawImage(me, 150, 80, 500, 500, hub[0] - 82, hub[1] - 70, 164, 164);
  c.restore();
  c.strokeStyle = approved ? C.green : C.cyan; c.lineWidth = 3; c.beginPath(); c.arc(...hub, 74, -1.57, -1.57 + Math.PI * 2 * Math.min(1, k / 0.62)); c.stroke();
  // the hand that decides
  if (k > 0.38) { const [hx, hy] = along([430, 380], [352, 292], ease((k - 0.38) / 0.22)); c.font = '54px sans-serif'; c.textAlign = 'center'; c.fillText('👆', hx, hy + (approved && k < 0.7 ? -6 : 0)); }
  label(c, 'Me, in the loop', hub[0], 148, C.white, 14, 'center', 700);
  const rag = ['Documents', 'Embeddings', 'Vector DB', 'Answer'];
  rag.forEach((n, i) => { const x = 28 + i * 152; if (i) wire(c, [x - 24, 414], [x, 414], C.violet); box(c, x, 394, 128, 40, 12); label(c, n, x + 64, 414, C.white, 13, 'center'); });
  dot(c, 92 + ((t * 0.45) % 1) * 456, 414, 6, C.green, 18);
  label(c, 'RAG retrieval feeding every agent', 320, 450, C.dim, 12, 'center');
}

export const scenes = [frontend, backend, devops, database, mobile, ai];
