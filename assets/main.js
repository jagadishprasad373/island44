(() => {
  'use strict';
  const grid = document.querySelector('.store-grid');
  if (!grid) return;
  const cards = [...grid.children];
  const obs = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });
  cards.forEach((c) => obs.observe(c));

  const last = cards[cards.length - 1];
  const retire = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      setTimeout(() => grid.classList.add('entered'), 500);
      retire.disconnect();
    }
  }, { threshold: 0.15 });
  if (last) retire.observe(last);
})();
