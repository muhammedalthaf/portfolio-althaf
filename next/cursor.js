// A small 3D companion follows the pointer: a different object in each section, and a hand wherever you can drag.
// The exact click point stays a dot; touch screens and reduced motion keep the normal cursor.
if (matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const bySection = { hero: 'arrow', about: 'star', agentix: 'bot', skills3d: 'cube', skills: 'gear', ai: 'chip', work: 'rocket', tools: 'wrench', journey: 'flag', contact: 'plane' };
  const draggable = '#model, .sphere, .showcase canvas, .workstation canvas';
  const names = [...new Set([...Object.values(bySection), 'hand', 'grab'])];
  names.forEach((n) => (new Image().src = `/next/img/fx/cur-${n}.webp`));

  const dot = document.createElement('i'), buddy = document.createElement('div'), img = new Image(), tag = document.createElement('span');
  dot.className = 'cur-dot'; buddy.className = 'cur-buddy'; img.alt = ''; tag.textContent = 'drag';
  buddy.append(img, tag);
  dot.hidden = buddy.hidden = true;
  document.body.append(buddy, dot);
  document.documentElement.classList.add('fx-cursor');

  let x = 0, y = 0, bx = 0, by = 0, target = null, down = false, shown = '';
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (dot.hidden) { bx = e.clientX; by = e.clientY; dot.hidden = buddy.hidden = false; }
    x = e.clientX; y = e.clientY; target = e.target;
  });
  addEventListener('pointerdown', () => (down = true));
  addEventListener('pointerup', () => (down = false));
  document.addEventListener('pointerleave', () => (dot.hidden = buddy.hidden = true));

  (function frame(now = 0) {
    requestAnimationFrame(frame);
    if (buddy.hidden) return;
    const under = document.elementFromPoint(x, y) || target;
    const drag = under?.closest(draggable);
    const typing = under?.closest('input, textarea');
    const hot = under?.closest('a, button, .panel3d');
    const name = drag ? (down ? 'grab' : 'hand') : bySection[under?.closest('section')?.id] || 'arrow';
    if (name !== shown) {
      shown = name;
      img.src = `/next/img/fx/cur-${name}.webp`;
      buddy.animate([{ scale: 0.3, rotate: '-90deg' }, { scale: 1, rotate: '0deg' }], { duration: 320, easing: 'cubic-bezier(.2,1.6,.4,1)' });
    }
    bx += (x - bx) * 0.22; by += (y - by) * 0.22;
    const lean = Math.max(-28, Math.min(28, (x - bx) * 0.6));
    const offset = drag ? [-26, -26] : [14, 12];
    buddy.style.transform = `translate(${bx + offset[0]}px,${by + offset[1] + Math.sin(now / 320) * 3}px) rotate(${lean}deg) scale(${down ? 0.85 : hot ? 1.35 : 1})`;
    dot.style.transform = `translate(${x}px,${y}px)`;
    dot.classList.toggle('hot', !!hot);
    buddy.classList.toggle('drag', !!drag);
    buddy.style.opacity = typing ? 0 : 1;
    dot.style.opacity = typing ? 0 : 1;
  })();
}
