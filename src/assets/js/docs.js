'use strict';
/* Docs helpers: sidebar filter, on-page contents with scroll tracking, previous/next links and copy buttons. */
(function () {
  const art = document.querySelector('.doc article'), side = document.getElementById('docsnav');
  if (!art || !side) return;
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  // Page title inside the article (the hero above the layout is hidden)
  const ph = document.querySelector('.page-head');
  if (ph) {
    const eb = ph.querySelector('.eyebrow'), h1 = ph.querySelector('h1'), sub = ph.querySelector('.sub');
    const box = document.createElement('header'); box.className = 'doc-title';
    box.innerHTML = (eb ? '<span class="eyebrow">' + eb.textContent + '</span>' : '') + (h1 ? '<h1>' + h1.innerHTML + '</h1>' : '') + (sub ? '<p>' + sub.innerHTML + '</p>' : '');
    art.insertBefore(box, art.firstChild); document.documentElement.classList.add('doc-has-js');
  }
  // Fixed sidebar and contents start where the header ends (the ticker above scrolls away)
  const top = document.querySelector('.top'), root = document.documentElement.style;
  const setHh = () => { const r = top ? top.getBoundingClientRect() : { height: 72, bottom: 72 }; root.setProperty('--hh', r.height + 'px'); root.setProperty('--st', Math.max(0, r.bottom) + 'px'); };
  setHh(); window.addEventListener('resize', setHh); window.addEventListener('scroll', setHh, { passive: true });

  // Sidebar: search box that filters the page links
  const links = $$('a', side);
  const norm = (p) => p.replace(/index\.html$/, '').replace(/\/+$/, '');
  links.forEach((a) => { if (norm(a.pathname) === norm(location.pathname)) { a.setAttribute('aria-current', 'page'); } });
  const input = document.createElement('input'); input.type = 'search'; input.placeholder = 'Search the docs'; input.className = 'side-search'; input.setAttribute('aria-label', 'Search the docs');
  side.insertBefore(input, side.firstChild);
  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    links.forEach((a) => { a.hidden = !!q && !a.textContent.toLowerCase().includes(q) && !(a.dataset.k || '').includes(q); });
    $$('.grp', side).forEach((g) => { let n = g.nextElementSibling, any = false; while (n && !n.classList.contains('grp')) { if (n.tagName === 'A' && !n.hidden) any = true; n = n.nextElementSibling; } g.hidden = !!q && !any; });
  });

  // Small screens: the page list sits behind a button
  const tg = document.createElement('button'); tg.type = 'button'; tg.className = 'side-toggle'; tg.textContent = 'Browse the docs \u25BE'; tg.setAttribute('aria-expanded', 'false');
  tg.addEventListener('click', () => { const o = side.classList.toggle('open'); tg.setAttribute('aria-expanded', String(o)); });
  side.insertBefore(tg, side.firstChild);

  // Previous / next page, in sidebar order
  const here = links.findIndex((a) => a.hasAttribute('aria-current'));
  if (here >= 0) {
    const mk = (a, cls, label) => a ? `<a class="${cls}" href="${a.getAttribute('href')}"><small>${label}</small>${a.textContent}</a>` : '';
    const prev = links[here - 1], next = links[here + 1];
    if (prev || next) art.insertAdjacentHTML('beforeend', `<nav class="pager" aria-label="Pages">${mk(prev, 'prev', '\u2190 Previous')}${mk(next, 'next', 'Next \u2192')}</nav>`);
  }

  // On-page contents
  const heads = $$('h2, h3', art).filter((h) => !h.closest('.callout'));
  heads.forEach((h, i) => { if (!h.id) h.id = (h.textContent || 'section').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + (i ? '-' + i : ''); });
  if (heads.length > 2) {
    const toc = document.createElement('aside'); toc.className = 'toc'; toc.setAttribute('aria-label', 'On this page');
    toc.innerHTML = '<b>On this page</b><nav>' + heads.map((h) => `<a class="${h.tagName === 'H3' ? 'l3' : 'l2'}" href="#${h.id}">${h.textContent}</a>`).join('') + '</nav>';
    art.parentElement.appendChild(toc);
    const tl = $$('a', toc);
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => { es.forEach((e) => { if (e.isIntersecting) { tl.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id)); } }); }, { rootMargin: '-90px 0px -70% 0px' });
      heads.forEach((h) => io.observe(h));
    }
  }

  // Copy buttons on code blocks
  $$('pre', art).forEach((p) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'copy'; b.textContent = 'Copy';
    b.addEventListener('click', () => { navigator.clipboard.writeText(p.innerText.replace(/\s*Copy$/, '')).then(() => { b.textContent = 'Copied'; setTimeout(() => (b.textContent = 'Copy'), 1500); }); });
    p.appendChild(b);
  });
})();
