// Turns a Blender render: swaps the still image for a canvas that plays its pre-rendered angles back and forth.
export function turn(img, url, count, { period = 5, phase = 0, drag = false, model } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  new IntersectionObserver(async ([e], observer) => {
    if (!e.isIntersecting) return;
    observer.disconnect();
    if (model) { // the real 3D model; the pre-rendered frames remain the fallback
      try {
        const { live } = await import('./live.js?v=3');
        await live(img, model, { period: period * 1.6, phase, drag });
        return;
      } catch (error) { console.warn('live 3D unavailable, using frames', error); }
    }
    // wait for every angle first, so the movement never stutters
    const frames = Array.from({ length: count }, (_, i) => Object.assign(new Image(), { src: url(String(i).padStart(2, '0')) }));
    if ((await Promise.all(frames.map((f) => f.decode().then(() => true, () => false)))).includes(false)) return;
    const canvas = document.createElement('canvas');
    canvas.width = frames[0].naturalWidth;
    canvas.height = frames[0].naturalHeight;
    canvas.className = img.className;
    canvas.setAttribute('aria-hidden', 'true');
    img.replaceWith(canvas);
    const ctx = canvas.getContext('2d');
    let shown = -1, raf = 0, grab = null;
    const draw = (now) => {
      const i = grab ? grab.i : Math.round(((1 - Math.cos((now / 1000 / period + phase) * Math.PI * 2)) / 2) * (count - 1));
      if (i !== shown) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(frames[(shown = i)], 0, 0);
      }
      raf = requestAnimationFrame(draw);
    };
    if (drag) {
      canvas.addEventListener('pointerdown', (e) => { grab = { x: e.clientX, from: shown, i: shown }; canvas.setPointerCapture(e.pointerId); });
      canvas.addEventListener('pointermove', (e) => {
        if (grab) grab.i = Math.max(0, Math.min(count - 1, Math.round(grab.from + ((e.clientX - grab.x) / canvas.clientWidth) * count * 1.4)));
      });
      const release = () => {
        if (!grab) return;
        phase = Math.acos(1 - (2 * grab.i) / (count - 1)) / (Math.PI * 2) - performance.now() / 1000 / period;
        grab = null;
      };
      canvas.addEventListener('pointerup', release);
      canvas.addEventListener('pointercancel', release);
    }
    new IntersectionObserver(([v]) => { cancelAnimationFrame(raf); if (v.isIntersecting) raf = requestAnimationFrame(draw); }).observe(canvas);
  }, { rootMargin: '60% 0px' }).observe(img);
}
