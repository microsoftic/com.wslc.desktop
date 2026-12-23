'use strict';
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Mobile menu
  const btn = document.querySelector('.menu'), nav = document.getElementById('nav');
  if (btn && nav) btn.addEventListener('click', () => { const o = nav.classList.toggle('open'); btn.setAttribute('aria-expanded', String(o)); });

  // Header gets a glass background after scrolling; hero window flattens as you scroll and follows the pointer slightly
  const top = document.querySelector('.top'), tilt = document.getElementById('tilt');
  let mx = 0;
  const onScroll = () => {
    if (top) top.classList.toggle('stuck', window.scrollY > 8);
    if (tilt && !reduce && window.innerWidth > 720) tilt.style.transform = `rotateX(${Math.max(0, 8 - window.scrollY / 45).toFixed(2)}deg) rotateY(${mx.toFixed(2)}deg) translateY(${(window.scrollY * -0.04).toFixed(1)}px)`;
  };
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  if (tilt && !reduce) document.addEventListener('mousemove', (e) => { mx = (e.clientX / window.innerWidth - 0.5) * 6; onScroll(); }, { passive: true });

  // Count-up numbers when they scroll into view
  const counters = document.querySelectorAll('[data-count]');
  if (counters.length && 'IntersectionObserver' in window && !reduce) {
    const co = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return; co.unobserve(e.target);
      const end = parseInt(e.target.dataset.count, 10), t0 = performance.now();
      const tick = (t) => { const p = Math.min(1, (t - t0) / 900); e.target.textContent = String(Math.round(end * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }), { threshold: 0.6 });
    counters.forEach((c) => { c.textContent = '0'; co.observe(c); });
  }

  // Reveal on scroll
  const rev = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 });
    rev.forEach((el) => io.observe(el));
  } else rev.forEach((el) => el.classList.add('in'));

  // Parallax: elements with data-speed translate relative to their distance from the viewport centre
  const px = Array.from(document.querySelectorAll('[data-speed]'));
  if (px.length && !reduce) {
    let ticking = false;
    const run = () => {
      const vh = window.innerHeight;
      for (const el of px) {
        const r = el.parentElement.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) continue;
        const d = (r.top + r.height / 2 - vh / 2) * parseFloat(el.dataset.speed);
        el.style.transform = `translate3d(0,${d.toFixed(1)}px,0)`;
      }
      ticking = false;
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(run); } }, { passive: true });
    window.addEventListener('resize', run); run();
  }

  // Release data from the static API generated at deploy time
  const fmt = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.ceil(n / 1024) + ' KB');
  const date = (s) => (s ? new Date(s).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '');
  const root = (document.querySelector('link[rel=icon]').getAttribute('href') || 'favicon.ico').replace('favicon.ico', '');
  const REPO = 'microsoftic/com.wslc.desktop';
  const kind = (n) => (/\.exe$/i.test(n) ? 'installer' : /\.blockmap$/i.test(n) ? 'blockmap' : /\.ya?ml$/i.test(n) ? 'updater-manifest' : /SHA256SUMS/i.test(n) ? 'checksums' : 'file');
  const norm = (r) => ({ version: String(r.tag_name).replace(/^v/, ''), tag: r.tag_name, name: r.name, publishedAt: r.published_at, prerelease: !!r.prerelease, url: r.html_url, notes: r.body || '', assets: (r.assets || []).map((a) => ({ name: a.name, kind: kind(a.name), arch: /arm64/i.test(a.name) ? 'arm64' : /x64/i.test(a.name) ? 'x64' : undefined, size: a.size, url: a.browser_download_url, sha256: (a.digest || '').replace(/^sha256:/, '') || undefined })) });
  // Live data straight from GitHub (so a new release shows immediately); the static API generated at deploy time is the fallback.
  let liveP = null;
  const live = () => liveP || (liveP = fetch('https://api.github.com/repos/' + REPO + '/releases?per_page=30', { headers: { Accept: 'application/vnd.github+json' } }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((l) => l.filter((r) => !r.draft).map(norm)));
  const stat = (f) => fetch(root + 'api/v1/' + f, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  const shape = (f, rs) => (f === 'latest.json' ? { latest: rs.find((r) => !r.prerelease) || null } : { releases: rs });
  const get = (f) => live().then((rs) => shape(f, rs)).catch(() => stat(f));

  document.querySelectorAll('[data-latest]').forEach((el) => get('latest.json').then((d) => {
    const l = d.latest; if (!l) { el.textContent = el.closest('a') ? '' : 'coming soon'; return; }
    el.textContent = el.dataset.latest === 'date' ? date(l.publishedAt) : 'v' + l.version;
  }).catch(() => { el.textContent = el.closest('a') ? '' : 'coming soon'; }));

  const dl = document.getElementById('downloads');
  if (dl) get('latest.json').then((d) => {
    const l = d.latest;
    if (!l) { dl.innerHTML = '<p class="mute">The first public release has not been published yet. Check back soon.</p>'; return; }
    const inst = l.assets.filter((a) => a.kind === 'installer');
    dl.innerHTML = `<p><span class="pill">Latest stable v${esc(l.version)}</span> <span class="mute">${esc(date(l.publishedAt))}</span></p><div class="cards">` +
      inst.map((a) => `<div class="card tilt"><h3>Windows ${a.arch ? esc(a.arch) : 'x64 + ARM64'}</h3><p>${esc(a.name)} · ${fmt(a.size)}</p>${a.sha256 ? `<p>SHA-256 <code>${esc(a.sha256.slice(0, 16))}…</code></p>` : ''}<p><a class="btn primary" href="${esc(a.url)}" rel="noopener">Download</a></p></div>`).join('') + '</div>' +
      `<p class="mute">Verify the file against <a href="${esc(l.url)}">SHA256SUMS.txt</a> on the release page before installing.</p>`;
  }).catch(() => { dl.innerHTML = '<p class="mute">Release information is unavailable right now. See <a href="https://github.com/microsoftic/com.wslc.desktop/releases">GitHub Releases</a>.</p>'; });

  const rl = document.getElementById('releases');
  if (rl) get('releases.json').then((d) => {
    if (!d.releases.length) { rl.innerHTML = '<p class="mute">No releases published yet.</p>'; return; }
    rl.innerHTML = d.releases.map((r) => `<article class="rel"><h3>v${esc(r.version)} <small>${esc(date(r.publishedAt))}${r.prerelease ? ' · pre-release' : ''}</small></h3><pre>${esc(r.notes || 'No notes.').slice(0, 4000)}</pre><p><a href="${esc(r.url)}">Release page &amp; files</a></p></article>`).join('');
  }).catch(() => { rl.innerHTML = '<p class="mute">Release notes are unavailable right now.</p>'; });
})();
