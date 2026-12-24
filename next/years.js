// Years of experience, added up from the dates in the Experience section (months between jobs are not counted).
(() => {
  const when = (s) => (s === 'Present' ? new Date() : new Date(`1 ${s}`));
  const month = (d) => d.getFullYear() * 12 + d.getMonth();
  const worked = new Set();
  for (const el of document.querySelectorAll('.job time')) {
    const [from, to] = el.textContent.split(' - ').map((s) => month(when(s.trim())));
    for (let m = from; m <= to; m++) worked.add(m);
  }
  const years = Math.floor(worked.size / 12);
  if (years) for (const el of document.querySelectorAll('.yrs')) {
    el.textContent = years;
    if (el.dataset.to) el.dataset.to = years;
  }
})();
