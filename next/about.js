// About: an ID card beside the bio, which lights up word by word. Every word stays readable the whole time.
const section = document.getElementById('about');
const bio = section.querySelector('.bio');
const row = document.createElement('div');
row.className = 'about-row';
bio.before(row);
const card = document.createElement('div');
card.className = 'idcard';
card.innerHTML = '<div><img src="img/me.webp" alt="Muhammed Althaf" loading="lazy"><strong>Muhammed Althaf</strong><span>Full Stack Developer &amp; AI Engineer</span><em>● available for freelance</em><i></i></div>';
row.append(card, bio);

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
}
