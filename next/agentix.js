// Agentix: the delivery stages stand on a 3D ring that turns as you scroll.
const section = document.getElementById('agentix');
const still = document.documentElement.classList.contains('static') || !window.ScrollTrigger;

if (!still) {
  section.classList.add('spin');
  const ring = section.querySelector('.ring3d');
  const stages = [...ring.children];
  const dots = [...section.querySelectorAll('.steps i')];
  const step = 360 / stages.length;
  const place = (progress) => {
    const raw = progress * (stages.length - 1), base = Math.floor(raw), f = raw - base;
    const at = base + f * f * (3 - 2 * f); // linger on each stage
    const radius = Math.min(innerWidth * (innerWidth <= 760 ? 0.62 : 0.34), 480);
    stages.forEach((card, i) => {
      const angle = ((i - at) * step * Math.PI) / 180, near = (Math.cos(angle) + 1) / 2;
      card.style.transform = `translate(-50%,-50%) translate3d(${Math.sin(angle) * radius}px,0,${(Math.cos(angle) - 1) * radius}px) rotateY(${Math.sin(angle) * 35}deg)`;
      card.style.opacity = 0.08 + Math.pow(near, 3) * 0.92;
      card.style.zIndex = Math.round(near * 100);
    });
    dots.forEach((d, i) => d.classList.toggle('on', i <= Math.round(at)));
  };
  place(0);
  ScrollTrigger.create({
    trigger: section.querySelector('.sdlc'), start: 'top top', end: () => `+=${innerHeight * 3.2}`,
    pin: true, invalidateOnRefresh: true, onUpdate: (s) => place(s.progress), onRefresh: (s) => place(s.progress),
  });
}
