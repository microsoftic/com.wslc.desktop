'use strict';
/* Pip, Microsoftic's guide penguin: eyes follow the mouse, waves, blinks, gives page tips and walks people through the product. */
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const root = (document.querySelector('link[rel=icon]').getAttribute('href') || 'favicon.ico').replace('favicon.ico', '');
  const ss = { get: (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) { /* ignore */ } } };

  const SVG = '<svg class="pip-svg" viewBox="0 0 120 140" role="img" aria-label="Pip, the Microsoftic guide penguin">' +
    '<ellipse cx="60" cy="134" rx="30" ry="5" fill="rgba(0,0,0,.25)"/>' +
    '<ellipse class="pip-foot" cx="44" cy="130" rx="13" ry="6"/><ellipse class="pip-foot" cx="76" cy="130" rx="13" ry="6"/>' +
    '<path class="pip-body" d="M60 20C34 20 22 40 22 66c0 34 12 60 38 60s38-26 38-60C98 40 86 20 60 20Z"/>' +
    '<ellipse class="pip-body" cx="22" cy="80" rx="9" ry="22" transform="rotate(12 22 80)"/>' +
    '<g class="pip-wing-r"><ellipse class="pip-body" cx="98" cy="80" rx="9" ry="22" transform="rotate(-12 98 80)"/></g>' +
    '<ellipse class="pip-belly" cx="60" cy="90" rx="27" ry="33"/>' +
    '<path class="pip-scarf" d="M33 76Q60 92 87 76l-2 11Q60 103 35 87Z"/><path class="pip-scarf" d="M72 92l9 22-10-3-3 8Z"/>' +
    '<circle class="pip-scarf" cx="60" cy="108" r="9"/><text x="60" y="112" text-anchor="middle" font-size="11" font-weight="800" fill="#fff" font-family="Segoe UI,Arial,sans-serif">M</text>' +
    '<ellipse class="pip-eye" cx="47" cy="48" rx="11" ry="12"/><ellipse class="pip-eye" cx="73" cy="48" rx="11" ry="12"/>' +
    '<g class="pp"><circle class="pip-pupil" cx="47" cy="50" r="5.5"/><circle cx="45" cy="48" r="1.8" fill="#fff"/></g>' +
    '<g class="pp"><circle class="pip-pupil" cx="73" cy="50" r="5.5"/><circle cx="71" cy="48" r="1.8" fill="#fff"/></g>' +
    '<ellipse class="pip-lid" cx="47" cy="48" rx="11.6" ry="12.6"/><ellipse class="pip-lid" cx="73" cy="48" rx="11.6" ry="12.6"/>' +
    '<ellipse class="pip-cheek" cx="37" cy="63" rx="5" ry="3.2"/><ellipse class="pip-cheek" cx="83" cy="63" rx="5" ry="3.2"/>' +
    '<path class="pip-beak" d="M52 58Q60 53 68 58Q66 69 60 71Q54 69 52 58Z"/>' +
    '<path class="pip-headset" d="M30 46C30 8 90 8 90 46"/><rect class="pip-cup" x="22" y="40" width="11" height="19" rx="5.5"/><rect class="pip-cup" x="87" y="40" width="11" height="19" rx="5.5"/>' +
    '<path class="pip-mic" d="M27 58Q29 76 47 72"/><circle class="pip-cup" cx="48" cy="72" r="3"/></svg>';

  // Big mascots embedded in pages
  $$('[data-mascot]').forEach((el) => { el.innerHTML = SVG; el.classList.add('mascot-big'); });

  // Eyes follow the pointer
  if (!reduce) {
    let px = 0, py = 0, pending = false;
    const look = () => {
      pending = false;
      $$('.pip-svg').forEach((s) => {
        const r = s.getBoundingClientRect(); if (!r.width) return;
        const dx = px - (r.left + r.width / 2), dy = py - (r.top + r.height * 0.36), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 220);
        const ox = (dx / d) * 3.4 * k, oy = (dy / d) * 3.4 * k;
        $$('.pp', s).forEach((p) => p.setAttribute('transform', `translate(${ox.toFixed(2)} ${oy.toFixed(2)})`));
      });
    };
    document.addEventListener('mousemove', (e) => { px = e.clientX; py = e.clientY; if (!pending) { pending = true; requestAnimationFrame(look); } }, { passive: true });
  }

  // Guide widget
  const slug = location.pathname.replace(/\/index\.html$/, '/').split('/').filter(Boolean);
  const page = slug.length ? slug.slice(-2).join('/') : '';
  const isHome = !slug.length || /\.github\.io$/.test(location.hostname) && slug.length === 1 && slug[0] === 'com.wslc.desktop';
  const here = document.getElementById('main') ? location.pathname : '';
  const key = location.pathname;

  const TIPS = [
    [/\/downloads\/?$/, 'Pick the latest version, or choose an older one below. I will show what each version needs.'],
    [/\/changelog\/?$/, 'Every release lists its new features. Open "Requirements" to check your PC.'],
    [/\/install\/?$/, 'Follow the steps from top to bottom. Click me if you get stuck.'],
    [/\/gallery\/?$/, 'Click a screenshot to see it full size, or swipe through the 3D gallery.'],
    [/\/about\/?$/, 'Say hi to the team! I am the one in the headset.'],
    [/\/features\//, 'Click any screenshot to enlarge it. Want the whole picture? Ask me for a tour.'],
    [/\/docs\//, 'Need the basics? Click me for the getting-started steps.'],
    [/\/support\/?$/, 'Most fixes are in the table below. Still stuck? Use the buttons at the bottom.']
  ];
  const HOWTO = [
    ['Download the installer', root + 'downloads/'],
    ['Install it (it asks for admin once)', root + 'install/'],
    ['Run the first-run check', root + 'docs/getting-started/'],
    ['Pull an image and start a container', root + 'features/containers/'],
    ['Ask the AI assistant', root + 'features/ai-assistant/'],
    ['Keep it up to date', root + 'docs/updates/']
  ];
  const TOUR = [
    { sel: '.hero h1', title: 'This is WSL Desktop', text: 'One Windows app for WSLC containers, WSL distributions and Kubernetes.' },
    { sel: '.scene', title: 'Real screens', text: 'These are screenshots of the real app. Move your mouse over them and they tilt.' },
    { sel: '.showcase', title: 'Scroll to explore', text: 'As you scroll, the screenshot on the left changes to match what you are reading.' },
    { sel: '.bento', title: 'Pick a feature', text: 'Every tile opens a page with the details, screenshots and tips.' },
    { sel: '.themes-fan', title: 'Choose your look', text: 'Use the Theme button in the header. The same eight themes are in the app.' },
    { sel: '.cta', title: 'Ready to try it?', text: 'Download the installer and follow the install guide. It takes a few minutes.' }
  ];
  const tourSteps = () => (/\/features\/|\/docs\/|\/about|\/changelog|\/downloads|\/install|\/gallery|\/support/.test(location.pathname) ? [] : TOUR.filter((s) => document.querySelector(s.sel)));

  const el = document.createElement('div'); el.id = 'pip';
  el.innerHTML = '<div class="pip-bubble" hidden role="status"><button type="button" aria-label="Dismiss">&times;</button><span class="msg"></span></div><div class="pip-panel" hidden role="dialog" aria-label="Pip, your guide"></div><button type="button" class="pip-btn" aria-label="Ask Pip, the guide" aria-expanded="false">' + SVG + '</button>';
  document.body.appendChild(el);
  const bubble = el.querySelector('.pip-bubble'), panel = el.querySelector('.pip-panel'), btn = el.querySelector('.pip-btn'), msg = bubble.querySelector('.msg');
  let hideT = 0, focusEl = null, tour = { i: 0 };

  const wave = (ms) => { el.classList.add('waving'); setTimeout(() => el.classList.remove('waving'), ms || 2400); };
  const say = (t, ms) => { msg.textContent = t; bubble.hidden = false; panel.hidden = true; wave(); clearTimeout(hideT); hideT = setTimeout(() => (bubble.hidden = true), ms || 9000); };
  bubble.querySelector('button').addEventListener('click', () => { bubble.hidden = true; });
  const clearFocus = () => { if (focusEl) { focusEl.classList.remove('pip-focus'); focusEl = null; } };
  const close = () => { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); clearFocus(); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

  const head = (sub) => `<div class="pip-head"><div class="pip-mini"></div><div><h3>Hi, I'm Pip</h3><p>${sub}</p></div><button type="button" class="close" aria-label="Close">&times;</button></div>`;
  const wire = () => panel.querySelector('.close').addEventListener('click', close);
  const menu = () => {
    clearFocus(); const steps = tourSteps();
    panel.innerHTML = head("Microsoftic's guide penguin. What would you like to do?") + '<ul class="pip-list">' +
      (steps.length ? '<li><button type="button" data-go="tour"><span class="n">&#9654;</span>Take a 30-second tour of this page</button></li>' : '') +
      '<li><button type="button" data-go="howto"><span class="n">?</span>How do I use WSL Desktop?</button></li>' +
      `<li><a href="${root}downloads/"><span class="n">&darr;</span>Download the app</a></li>` +
      `<li><a href="${root}docs/requirements/"><span class="n">&#10003;</span>Check system requirements</a></li>` +
      `<li><a href="${root}features/themes/"><span class="n">&#9728;</span>Pick a theme</a></li>` +
      `<li><a href="${root}support/"><span class="n">&#9993;</span>I need help</a></li></ul>`;
    wire(); panel.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => (b.dataset.go === 'tour' ? startTour() : howto())));
  };
  const howto = () => {
    clearFocus();
    panel.innerHTML = head('Six steps from zero to your first container.') + '<ul class="pip-list">' + HOWTO.map((s, i) => `<li><a href="${s[1]}"><span class="n">${i + 1}</span>${s[0]}</a></li>`).join('') + '</ul><div class="pip-nav"><button type="button" data-back>Back</button></div>';
    wire(); panel.querySelector('[data-back]').addEventListener('click', menu);
  };
  const step = () => {
    const steps = tourSteps(), s = steps[tour.i]; if (!s) { menu(); return; }
    clearFocus(); const t = document.querySelector(s.sel);
    if (t) { focusEl = t; t.classList.add('pip-focus'); t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); }
    panel.innerHTML = head('Tour') + `<p class="pip-step-count">Step ${tour.i + 1} of ${steps.length}</p><h3>${s.title}</h3><p>${s.text}</p><div class="pip-nav"><button type="button" data-prev ${tour.i ? '' : 'disabled'}>Back</button><button type="button" class="primary" data-next>${tour.i === steps.length - 1 ? 'Done' : 'Next'}</button></div>`;
    wire(); panel.querySelector('[data-prev]').addEventListener('click', () => { tour.i = Math.max(0, tour.i - 1); step(); });
    panel.querySelector('[data-next]').addEventListener('click', () => { if (tour.i >= steps.length - 1) { close(); say('That is the tour! Download when you are ready.', 6000); } else { tour.i++; step(); } });
  };
  const startTour = () => { tour.i = 0; step(); };

  btn.addEventListener('click', () => {
    if (!panel.hidden) { close(); return; }
    bubble.hidden = true; btn.setAttribute('aria-expanded', 'true'); panel.hidden = false; wave(); menu();
    const mini = panel.querySelector('.pip-mini'); if (mini) mini.innerHTML = SVG;
  });
  new MutationObserver(() => { const mini = panel.querySelector('.pip-mini'); if (mini && !mini.firstChild) mini.innerHTML = SVG; }).observe(panel, { childList: true });

  // Friendly first-visit tip per page (once per session)
  const tip = (isHome ? 'Hi, I am Pip! Want a quick tour? Just click me.' : (TIPS.find((t) => t[0].test(location.pathname)) || [])[1]);
  if (tip && !ss.get('pip:' + key) && document.documentElement.getAttribute('data-mode') !== 'agent') setTimeout(() => { ss.set('pip:' + key, '1'); say(tip); }, 3500);
  void here; void page;
})();
