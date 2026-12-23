'use strict';
/* Mouse and motion effects: cursor glow and ring, hero grid spotlight, magnetic buttons, typed headline. */
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  // Typed headline: cycles through the words in data-typed ("a|b|c")
  $$('[data-typed]').forEach((el) => {
    const words = el.dataset.typed.split('|'); let w = 0, i = 0, del = false;
    if (reduce) { el.textContent = words[0]; return; }
    const tick = () => {
      const word = words[w];
      i += del ? -1 : 1; el.textContent = word.slice(0, i);
      let d = del ? 35 : 75;
      if (!del && i === word.length) { del = true; d = 1500; } else if (del && i === 0) { del = false; w = (w + 1) % words.length; d = 350; }
      setTimeout(tick, d);
    };
    tick();
  });

  if (!fine || reduce) return;
  const glow = document.querySelector('.cursor-glow'), ring = document.querySelector('.cursor-ring');
  let mx = innerWidth / 2, my = innerHeight / 3, rx = mx, ry = my, gx = mx, gy = my, raf = 0;
  const frame = () => {
    rx += (mx - rx) * 0.22; ry += (my - ry) * 0.22; gx += (mx - gx) * 0.12; gy += (my - gy) * 0.12;
    if (ring) ring.style.transform = `translate3d(${rx.toFixed(1)}px,${ry.toFixed(1)}px,0)`;
    if (glow) glow.style.transform = `translate3d(${gx.toFixed(1)}px,${gy.toFixed(1)}px,0)`;
    raf = (Math.abs(mx - rx) + Math.abs(my - ry) + Math.abs(mx - gx) + Math.abs(my - gy) > 0.5) ? requestAnimationFrame(frame) : 0;
  };
  document.addEventListener('mousemove', (e) => {
    mx = e.clientX; my = e.clientY; document.body.classList.add('has-cursor');
    if (!raf) raf = requestAnimationFrame(frame);
    if (ring) ring.classList.toggle('hover', !!e.target.closest('a,button,select,summary,[data-lightbox],.cf-item'));
  }, { passive: true });
  document.addEventListener('mouseleave', () => document.body.classList.remove('has-cursor'));

  // Hero grid lights up under the pointer
  $$('.hero,.prod-hero,.page-head').forEach((h) => {
    const lit = document.createElement('div'); lit.className = 'grid-lit'; h.prepend(lit);
    h.addEventListener('mousemove', (e) => { const r = h.getBoundingClientRect(); h.style.setProperty('--mx', (e.clientX - r.left) + 'px'); h.style.setProperty('--my', (e.clientY - r.top) + 'px'); }, { passive: true });
  });

  // Magnetic buttons
  $$('.btn.primary,.nav-cta').forEach((b) => {
    b.addEventListener('mousemove', (e) => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1)}px,${((e.clientY - r.top - r.height / 2) * 0.28).toFixed(1)}px)`; });
    b.addEventListener('mouseleave', () => { b.style.transform = ''; });
  });
})();
