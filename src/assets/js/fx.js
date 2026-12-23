'use strict';
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  // Scroll progress bar
  const bar = document.querySelector('.progress');
  const onScroll = () => { if (bar) { const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${h > 0 ? Math.min(1, scrollY / h) : 0})`; } };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Product dropdown (click for touch, outside click closes)
  $$('.dd').forEach((dd) => {
    const b = dd.querySelector('.dd-btn');
    b.addEventListener('click', (e) => { e.stopPropagation(); const o = dd.classList.toggle('open'); b.setAttribute('aria-expanded', String(o)); });
  });
  document.addEventListener('click', () => $$('.dd.open').forEach((d) => { d.classList.remove('open'); d.querySelector('.dd-btn').setAttribute('aria-expanded', 'false'); }));

  if (reduce) { $$('.sticky-frame .win').forEach((w, i) => w.classList.toggle('on', i === 0)); }

  // 3D hero scene: follows the pointer and eases flat while scrolling
  const scene = document.querySelector('.scene');
  if (scene && !reduce) {
    let px = 0, py = 0;
    const set = () => { const sc = Math.min(1, scrollY / 600); scene.style.setProperty('--rx', (10 - sc * 10 + py * -4).toFixed(2) + 'deg'); scene.style.setProperty('--ry', (px * 8).toFixed(2) + 'deg'); };
    document.addEventListener('mousemove', (e) => { px = e.clientX / innerWidth - 0.5; py = e.clientY / innerHeight - 0.5; set(); }, { passive: true });
    addEventListener('scroll', set, { passive: true }); set();
  }

  // Tilt + glare on cards
  if (!reduce && matchMedia('(hover:hover)').matches) {
    $$('.tilt').forEach((el) => {
      el.addEventListener('mousemove', (e) => {
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.style.transform = `perspective(900px) rotateX(${((0.5 - y) * 9).toFixed(2)}deg) rotateY(${((x - 0.5) * 11).toFixed(2)}deg) translateZ(6px)`;
        el.style.setProperty('--gx', x * 100 + '%'); el.style.setProperty('--gy', y * 100 + '%');
      });
      el.addEventListener('mouseleave', () => { el.style.transform = ''; });
    });
  }

  // Scroll showcase: the sticky screenshot flips as each step scrolls into view
  const steps = $$('.sstep'), wins = $$('.sticky-frame .win');
  if (steps.length && wins.length && 'IntersectionObserver' in window) {
    wins[0].classList.add('on'); steps[0].classList.add('on');
    const so = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      const i = steps.indexOf(e.target);
      steps.forEach((s, k) => s.classList.toggle('on', k === i)); wins.forEach((w, k) => w.classList.toggle('on', k === i));
    }), { rootMargin: '-45% 0px -45% 0px' });
    steps.forEach((s) => so.observe(s));
  }

  // Lightbox for any image marked data-lightbox
  const lb = document.createElement('div'); lb.className = 'lightbox'; lb.innerHTML = '<button type="button">Close</button><img alt="">';
  document.body.appendChild(lb);
  const closeLb = () => lb.classList.remove('open');
  lb.addEventListener('click', closeLb); addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLb(); });
  const openLb = (src, alt) => { const i = lb.querySelector('img'); i.src = src; i.alt = alt || ''; lb.classList.add('open'); };
  $$('[data-lightbox]').forEach((i) => { i.style.cursor = 'zoom-in'; i.addEventListener('click', () => openLb(i.currentSrc || i.src, i.alt)); });

  // Coverflow gallery
  const cf = document.querySelector('.coverflow');
  if (cf) {
    const items = $$('.cf-item', cf), cap = document.querySelector('.cf-cap');
    let cur = 0, timer = 0;
    const layout = () => {
      items.forEach((it, i) => {
        const d = i - cur, a = Math.abs(d), narrow = innerWidth < 760, step = narrow ? 26 : 34;
        it.style.transform = `translate(-50%,-50%) translateX(${d * step}%) translateZ(${-a * 140}px) rotateY(${Math.max(-1, Math.min(1, d)) * -(reduce ? 0 : 42)}deg) scale(${a === 0 ? 1 : 0.9})`;
        it.style.opacity = a > 2 ? 0 : 1 - a * 0.22; it.style.zIndex = String(10 - a); it.style.pointerEvents = a > 2 ? 'none' : 'auto';
      });
      const im = items[cur].querySelector('img'); if (cap) cap.innerHTML = `${im.dataset.title}<small>${im.dataset.desc}</small>`;
    };
    const go = (n) => { cur = (n + items.length) % items.length; layout(); };
    items.forEach((it, i) => it.addEventListener('click', () => (i === cur ? openLb(it.querySelector('img').src, it.querySelector('img').alt) : go(i))));
    document.querySelector('.cf-prev').addEventListener('click', () => { go(cur - 1); restart(); });
    document.querySelector('.cf-next').addEventListener('click', () => { go(cur + 1); restart(); });
    const restart = () => { clearInterval(timer); if (!reduce) timer = setInterval(() => go(cur + 1), 5000); };
    let x0 = null; cf.addEventListener('pointerdown', (e) => { x0 = e.clientX; }); cf.addEventListener('pointerup', (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 50) { go(cur + (e.clientX < x0 ? 1 : -1)); restart(); } x0 = null; });
    addEventListener('resize', layout); layout(); restart();
    $$('.thumbs button').forEach((b, i) => b.addEventListener('click', () => { go(i); restart(); scrollTo({ top: cf.getBoundingClientRect().top + scrollY - 100, behavior: reduce ? 'auto' : 'smooth' }); }));
  }
})();
