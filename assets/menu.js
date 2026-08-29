(() => {
  'use strict';
  const dataEl = document.getElementById('menuData');
  const listEl = document.getElementById('menuList');
  const filtersEl = document.getElementById('menuFilters');
  const searchEl = document.getElementById('menuSearch');
  const emptyEl = document.getElementById('menuEmpty');
  if (!dataEl || !listEl) return;

  const items = JSON.parse(dataEl.textContent);
  const categories = ['All', ...new Set(items.map((i) => i.category))];
  let activeCategory = 'All';
  let query = '';

  function badge(cls, label) {
    return `<span class="badge ${cls}">${label}</span>`;
  }

  function itemHtml(item) {
    const badges = [
      item.best ? badge('badge-best', 'Bestseller') : '',
      item.veg ? badge('badge-veg', 'Veg') : badge('badge-nonveg', 'Non-Veg'),
      item.spicy ? badge('badge-spicy', 'Spicy') : '',
      item.available === false ? badge('badge-out', 'Sold out today') : '',
    ].join('');
    return `
      <li class="menu-item${item.available === false ? ' unavailable' : ''}">
        <div class="item-photo" aria-hidden="true">${item.photoLabel || 'Photo'}</div>
        <div class="item-body">
          <div class="item-top">
            <span class="item-name">${item.name}</span>
            <span class="item-price">${item.price}</span>
          </div>
          <p class="item-desc">${item.desc || ''}</p>
          <div class="item-badges">${badges}</div>
        </div>
      </li>`;
  }

  function render() {
    const q = query.trim().toLowerCase();
    const filtered = items.filter((i) => {
      const inCategory = activeCategory === 'All' || i.category === activeCategory;
      const inSearch = !q || i.name.toLowerCase().includes(q) || (i.desc || '').toLowerCase().includes(q);
      return inCategory && inSearch;
    });
    if (filtered.length === 0) {
      listEl.innerHTML = '';
      emptyEl.hidden = false;
    } else {
      emptyEl.hidden = true;
      listEl.innerHTML = filtered.map(itemHtml).join('');
    }
  }

  filtersEl.innerHTML = categories
    .map((c, i) => `<button class="filter-pill" type="button" aria-pressed="${i === 0}" data-cat="${c}">${c}</button>`)
    .join('');

  filtersEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-pill');
    if (!btn) return;
    activeCategory = btn.dataset.cat;
    [...filtersEl.children].forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    render();
  });

  searchEl.addEventListener('input', () => {
    query = searchEl.value;
    render();
  });

  render();
})();
