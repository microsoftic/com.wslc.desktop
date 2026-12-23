'use strict';
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  // Mobile menu
  const btn = document.querySelector('.menu'), nav = document.getElementById('nav');
  if (btn && nav) btn.addEventListener('click', () => { const o = nav.classList.toggle('open'); btn.setAttribute('aria-expanded', String(o)); });

  // Glass header after scrolling
  const top = document.querySelector('.top');
  const onScroll = () => { if (top) top.classList.toggle('stuck', window.scrollY > 8); };
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Theme switcher (themes mirror the desktop app)
  const NAMES = { 'glass-dark': 'iOS Glass Dark', 'glass-light': 'iOS Glass Light', 'docker-dark': 'Docker Dark', 'docker-light': 'Docker Light', 'material-dark': 'Material Dark', 'material-light': 'Material Light', 'fluent-dark': 'Windows 11 Dark', 'fluent-light': 'Windows 11 Light' };
  const applyTheme = (t) => {
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('site-theme', t); } catch (e) { /* storage blocked */ }
    $$('[data-set-theme]').forEach((b) => (b.dataset.setTheme === t ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    const n = document.querySelector('.theme-name'); if (n) n.textContent = NAMES[t] || 'Theme';
  };
  $$('[data-set-theme]').forEach((b) => b.addEventListener('click', () => applyTheme(b.dataset.setTheme)));
  applyTheme(document.documentElement.getAttribute('data-theme') || 'glass-dark');

  // Mark the current docs page in the side navigation
  $$('#docsnav a').forEach((a) => { if (a.href.split('#')[0] === location.href.split('#')[0].split('?')[0]) a.setAttribute('aria-current', 'page'); });

  // Reveal on scroll
  const rev = $$('.reveal');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 });
    rev.forEach((el) => io.observe(el));
  } else rev.forEach((el) => el.classList.add('in'));

  // Count-up numbers
  const counters = $$('[data-count]');
  if (counters.length && 'IntersectionObserver' in window && !reduce) {
    const co = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return; co.unobserve(e.target);
      const end = parseInt(e.target.dataset.count, 10), t0 = performance.now();
      const tick = (t) => { const p = Math.min(1, (t - t0) / 900); e.target.textContent = String(Math.round(end * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }), { threshold: 0.6 });
    counters.forEach((c) => { c.textContent = '0'; co.observe(c); });
  }

  // Parallax for elements with data-speed
  const px = $$('[data-speed]');
  if (px.length && !reduce) {
    let ticking = false;
    const run = () => { const vh = innerHeight; for (const el of px) { const r = el.parentElement.getBoundingClientRect(); if (r.bottom < -200 || r.top > vh + 200) continue; el.style.transform = `translate3d(0,${((r.top + r.height / 2 - vh / 2) * parseFloat(el.dataset.speed)).toFixed(1)}px,0)`; } ticking = false; };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(run); } }, { passive: true }); addEventListener('resize', run); run();
  }
})();
