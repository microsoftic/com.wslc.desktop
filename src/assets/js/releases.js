'use strict';
(function () {
  const REPO = 'microsoftic/com.wslc.desktop';
  const root = (document.querySelector('link[rel=icon]').getAttribute('href') || 'favicon.ico').split('?')[0].replace('favicon.ico', '');
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.ceil(n / 1024) + ' KB');
  const date = (s) => (s ? new Date(s).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '');
  const safeUrl = (u) => (/^https:\/\//i.test(u) ? u : '#');
  // Inline markdown subset: `code`, **bold**, [text](https://...)
  const md = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" rel="noopener">$1</a>');

  const kind = (n) => (/\.exe$/i.test(n) ? 'installer' : /\.blockmap$/i.test(n) ? 'blockmap' : /\.ya?ml$/i.test(n) ? 'updater-manifest' : /SHA256SUMS/i.test(n) ? 'checksums' : 'file');
  const chanOf = (v) => (/-(alpha|beta|gamma)\./.exec(v) || [])[1] || 'stable';
  const norm = (r) => ({ channel: chanOf(String(r.tag_name)), version: String(r.tag_name).replace(/^v/, ''), tag: r.tag_name, name: r.name, publishedAt: r.published_at, prerelease: !!r.prerelease, url: r.html_url, notes: r.body || '', assets: (r.assets || []).map((a) => ({ name: a.name, kind: kind(a.name), arch: /arm64/i.test(a.name) ? 'arm64' : /x64/i.test(a.name) ? 'x64' : undefined, size: a.size, url: a.browser_download_url, sha256: (a.digest || '').replace(/^sha256:/, '') || undefined })) });
  const ORDER = { gamma: 3, beta: 2, alpha: 1 };
  const semcmp = (a, b) => { const [ab, ap = ''] = a.split('-'), [bb, bp = ''] = b.split('-'); const x = ab.split('.').map(Number), y = bb.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i] ? 1 : -1; if (!ap && !bp) return 0; if (!ap) return 1; if (!bp) return -1; const [an, am = '0'] = ap.split('.'), [bn, bm = '0'] = bp.split('.'); if (an !== bn) return (ORDER[an] || 0) > (ORDER[bn] || 0) ? 1 : -1; return Number(am) - Number(bm); };

  // Live data straight from GitHub (new releases appear immediately); the static API generated at deploy time is the fallback.
  const staticRel = () => fetch(root + 'api/v1/releases.json', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((d) => d.releases || []);
  const liveRel = () => fetch('https://api.github.com/repos/' + REPO + '/releases?per_page=100', { headers: { Accept: 'application/vnd.github+json' } }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((l) => l.filter((r) => !r.draft).map(norm));
  let relP = null;
  // Everything published (stable and pre-releases), newest first. Stable and under-development builds are shown separately.
  const allReleases = () => relP || (relP = liveRel().catch(staticRel).then((l) => l.map((r) => ({ ...r, channel: r.channel || chanOf(r.version) })).sort((a, b) => semcmp(b.version, a.version))));
  const releases = () => allReleases().then((l) => l.filter((r) => r.channel === 'stable'));
  const devReleases = () => allReleases().then((l) => l.filter((r) => r.channel !== 'stable'));
  const CH = { gamma: ['Gamma', 'qa', 'Release candidates under QA. The closest to the next stable release.'], beta: ['Beta', 'dev', 'The newest development builds. Features land here first and may be unstable.'], alpha: ['Alpha', 'test', 'Builds under testing. May contain known issues.'] };
  let reqP = null;
  const requirements = () => reqP || (reqP = fetch(root + 'data/requirements.json', { cache: 'no-cache' }).then((r) => r.json()).catch(() => ({ default: REQ_DEFAULT, versions: {} })));
  // Built-in defaults, used when data/requirements.json cannot be loaded, and for every version without its own entry.
  const REQ_DEFAULT = { windows: 'Windows 11, or Windows 10 22H2 or newer', architecture: 'x64 or ARM64 (one installer covers both)', memory: '8 GB RAM recommended (4 GB minimum)', disk: 'About 2 GB free for the app, plus space for images and volumes', virtualization: 'Enabled in BIOS/UEFI', wsl: 'Windows Subsystem for Linux (the installer sets it up when missing)', wslc: 'WSLC runtime for container features (the installer sets it up when missing)', permissions: 'Administrator rights only for the installer; the app runs as a normal user' };
  // A version uses, in order: its own entry, the entry of its base version (1.1.0-beta.2 -> 1.1.0), or the nearest older entry; all on top of the defaults.
  const reqFor = (req, v) => {
    const vers = (req && req.versions) || {}; const base = String(v).split('-')[0]; const keys = Object.keys(vers).sort(semcmp);
    const own = vers[v] || vers[base] || vers[keys.filter((k) => semcmp(k, base) <= 0).pop()] || {};
    return Object.assign({}, REQ_DEFAULT, (req && req.default) || {}, own);
  };

  const REQ_LABELS = [['windows', 'Windows'], ['architecture', 'Architecture'], ['memory', 'Memory'], ['disk', 'Disk'], ['virtualization', 'Virtualization'], ['wsl', 'WSL'], ['wslc', 'WSLC'], ['permissions', 'Permissions']];
  const reqHtml = (r) => '<dl class="req-grid">' + REQ_LABELS.filter(([k]) => r[k]).map(([k, l]) => `<div><dt>${l}</dt><dd>${esc(r[k])}</dd></div>`).join('') + '</dl>' + (r.note ? `<p class="mute">${esc(r.note)}</p>` : '');

  const parseNotes = (md0) => {
    const groups = []; let cur = null, section = '';
    for (const l of String(md0 || '').split(/\r?\n/)) {
      if (/^---+\s*$/.test(l)) break;
      let m;
      if ((m = /^##\s+(?!#)(.+)$/.exec(l))) { section = m[1].trim(); cur = null; continue; }
      if ((m = /^###\s+(.+)$/.exec(l))) { cur = { name: m[1].trim(), items: [] }; groups.push(cur); continue; }
      if ((m = /^[-*]\s+(.*)$/.exec(l))) { if (!cur) { cur = { name: 'Changes', items: [] }; groups.push(cur); } const t = /^\*\*(.+?)\*\*:?\s*(.*)$/.exec(m[1]); cur.items.push(t ? { t: t[1].replace(/:$/, ''), d: t[2] } : { t: '', d: m[1] }); }
    }
    const by = {}; groups.forEach((g) => { (by[g.name] = by[g.name] || { name: g.name, items: [] }).items.push(...g.items); });
    const order = ['Added', 'Changed', 'Fixed', 'Security', 'Removed']; const out = Object.values(by);
    out.sort((a, b) => { const x = order.indexOf(a.name), y = order.indexOf(b.name); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y); });
    return out;
  };
  const ICON = { Added: '\u2728', Changed: '\u{1F527}', Fixed: '\u{1F41B}', Security: '\u{1F6E1}', Removed: '\u{1F5D1}' };

  const installer = (r) => r.assets.find((a) => a.kind === 'installer');
  const sums = (r) => r.assets.find((a) => a.kind === 'checksums');
  const dlButtons = (r) => { const i = installer(r), c = sums(r); return (i ? `<a class="btn primary" href="${esc(i.url)}" rel="noopener">Download ${i.size ? '<small>' + fmt(i.size) + '</small>' : ''}</a>` : '') + (c ? `<a class="btn" href="${esc(c.url)}" rel="noopener">Checksums</a>` : ''); };
  // Only product features are shown to visitors (the "Added" list), never the full internal change history.
  const featuresOf = (r) => { const gs = parseNotes(r.notes); const g = gs.find((x) => x.name === 'Added') || gs.find((x) => x.name === 'Changed'); return g ? g.items : []; };

  const groupHtml = (g, limit) => {
    const shown = g.items.slice(0, limit), more = g.items.slice(limit);
    const item = (i) => `<li>${i.t ? `<b>${esc(i.t)}</b>` : ''}${i.t && i.d ? '<span>' + md(i.d) + '</span>' : !i.t ? '<span>' + md(i.d) + '</span>' : ''}</li>`;
    return `<section class="chg chg-${esc(g.name.toLowerCase())}"><h4><span aria-hidden="true">${ICON[g.name] || '\u2022'}</span> ${esc(g.name)} <small>${g.items.length}</small></h4><ul>${shown.map(item).join('')}</ul>` +
      (more.length ? `<ul class="more" hidden>${more.map(item).join('')}</ul><button type="button" class="show-more" data-n="${more.length}">Show ${more.length} more</button>` : '') + '</section>';
  };

  // [data-latest] pills
  const latestEls = document.querySelectorAll('[data-latest]');
  if (latestEls.length) releases().then((rs) => { const l = rs[0]; latestEls.forEach((el) => { el.textContent = !l ? (el.closest('a') ? '' : 'coming soon') : el.dataset.latest === 'date' ? date(l.publishedAt) : 'v' + l.version; }); }).catch(() => latestEls.forEach((el) => { el.textContent = el.closest('a') ? '' : 'coming soon'; }));

  // Downloads page: latest + choose any version
  const dlLatest = $('#dl-latest'), dlPick = $('#dl-picker');
  if (dlLatest || dlPick) Promise.all([releases(), requirements()]).then(([rs, req]) => {
    if (!rs.length) { const m = '<p class="mute">The first public release has not been published yet. Check back soon.</p>'; if (dlLatest) dlLatest.innerHTML = m; return; }
    const l = rs[0];
    if (dlLatest) dlLatest.innerHTML = `<div class="dl-hero tilt"><div><span class="pill"><i class="dot"></i> Latest stable</span><h2>WSL Desktop ${esc('v' + l.version)}</h2><p class="mute">Released ${esc(date(l.publishedAt))} · ${installer(l) ? esc(installer(l).name) : ''}</p>${installer(l) && installer(l).sha256 ? `<p class="mute">SHA-256 <code>${esc(installer(l).sha256.slice(0, 24))}…</code></p>` : ''}<div class="btns">${dlButtons(l)}</div></div><div><h3>Requirements</h3>${reqHtml(reqFor(req, l.version))}</div></div>`;
    if (dlPick) {
      dlPick.innerHTML = `<div class="vp"><label for="vsel"><b>Choose a version</b></label><select id="vsel">${rs.map((r) => `<option value="${esc(r.version)}">v${esc(r.version)} · ${esc(date(r.publishedAt))}${r === rs[0] ? ' (latest)' : ''}</option>`).join('')}</select></div><div id="vpanel"></div>` +
        `<h3 class="gap">Version history</h3><div class="table-wrap"><table><thead><tr><th>Version</th><th>Released</th><th>Installer</th><th>Size</th><th></th></tr></thead><tbody>${rs.map((r) => { const i = installer(r); return `<tr><td><b>v${esc(r.version)}</b>${r === rs[0] ? ' <span class="tag">latest</span>' : ''}</td><td>${esc(date(r.publishedAt))}</td><td>${i ? esc(i.name) : '-'}</td><td>${i ? fmt(i.size) : '-'}</td><td class="act">${i ? `<a class="btn sm" href="${esc(i.url)}" rel="noopener">Download</a>` : ''} <a class="btn sm" href="${root}changelog/#v${esc(r.version)}">What's new</a></td></tr>`; }).join('')}</tbody></table></div>`;
      const panel = $('#vpanel'), sel = $('#vsel');
      const show = (v) => { const r = rs.find((x) => x.version === v) || rs[0]; const hi = featuresOf(r).filter((i) => i.t).slice(0, 5); panel.innerHTML = `<div class="dl-hero"><div><h3>v${esc(r.version)}</h3><p class="mute">Released ${esc(date(r.publishedAt))}</p><div class="btns">${dlButtons(r)}</div>${hi.length ? `<h4>Highlights</h4><ul class="checks">${hi.map((i) => `<li>${esc(i.t)}</li>`).join('')}</ul>` : ''}<p><a href="${root}changelog/#v${esc(r.version)}">See what's new in this version</a></p></div><div><h3>Requirements for v${esc(r.version)}</h3>${reqHtml(reqFor(req, r.version))}</div></div>`; };
      sel.addEventListener('change', () => show(sel.value)); show(rs[0].version);
    }
  }).catch(() => { const m = '<p class="mute">Release information is unavailable right now. Please try again shortly.</p>'; if (dlLatest) dlLatest.innerHTML = m; if (dlPick) dlPick.innerHTML = ''; });

  // Downloads page: builds under development (beta, alpha, gamma), kept separate from stable
  const dlDev = $('#dl-dev');
  if (dlDev) Promise.all([devReleases(), requirements()]).then(([ds, req]) => {
    if (!ds.length) { dlDev.innerHTML = '<p class="mute">No pre-release builds are published right now.</p>'; return; }
    const latestBy = {}; ds.forEach((r) => { if (!latestBy[r.channel]) latestBy[r.channel] = r; });
    const cards = ['gamma', 'beta', 'alpha'].filter((c) => latestBy[c]).map((c) => { const r = latestBy[c], i = installer(r), info = CH[c]; return `<div class="card tilt dev-card"><span class="tag ch-${c}">${info[0]}</span> <span class="mute">from ${info[1]}</span><h3>v${esc(r.version)}</h3><p>${esc(info[2])}</p><p class="mute">${esc(date(r.publishedAt))}${i ? ' · ' + fmt(i.size) : ''}</p><details class="req"><summary>Requirements</summary>${reqHtml(reqFor(req, r.version))}</details><p class="btns">${dlButtons(r)}</p></div>`; }).join('');
    const rows = ds.map((r) => { const i = installer(r); return `<tr><td><b>v${esc(r.version)}</b> <span class="tag ch-${esc(r.channel)}">${esc(r.channel)}</span></td><td>${esc(date(r.publishedAt))}</td><td>${i ? fmt(i.size) : '-'}</td><td class="act">${i ? `<a class="btn sm" href="${esc(i.url)}" rel="noopener">Download</a>` : ''} <a class="btn sm" href="${root}changelog/#v${esc(r.version)}">What's new</a></td></tr>`; }).join('');
    dlDev.innerHTML = `<div class="cards">${cards}</div><details class="req all-dev"><summary>All ${ds.length} pre-release builds</summary><div class="table-wrap"><table><thead><tr><th>Version</th><th>Released</th><th>Size</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
  }).catch(() => { dlDev.innerHTML = '<p class="mute">Pre-release information is unavailable right now.</p>'; });

  // Changelog page: one card per release with features, requirements and downloads
  const cl = $('#changelog');
  if (cl) Promise.all([allReleases(), requirements()]).then(([all, req]) => {
    if (!all.length) { cl.innerHTML = '<p class="mute">No releases published yet.</p>'; return; }
    let kindSel = 'stable';
    const list = () => all.filter((r) => (kindSel === 'stable' ? r.channel === 'stable' : r.channel !== 'stable'));
    const filter = $('#cl-filter'), tabs = $('#cl-tabs');
    const fillFilter = () => { if (filter) filter.innerHTML = '<option value="">All versions</option>' + list().map((r) => `<option value="${esc(r.version)}">v${esc(r.version)} · ${esc(date(r.publishedAt))}</option>`).join(''); };
    const card = (r, i) => {
      const feats = featuresOf(r), inst = installer(r), LIM = 9, dev = r.channel !== 'stable';
      const tile = (f) => `<div class="feat-tile"><b>${esc(f.t || 'Improvement')}</b><span>${md(f.d || '')}</span></div>`;
      const more = feats.slice(LIM);
      return `<article class="rel-card reveal in${dev ? ' dev' : ''}" id="v${esc(r.version)}" data-version="${esc(r.version)}"><header><div class="vbadge">v${esc(r.version)}</div><div class="rel-title"><h3>WSL Desktop ${esc(r.version)}${!dev && i === 0 ? ' <span class="tag">latest</span>' : ''}${dev ? ` <span class="tag ch-${esc(r.channel)}">${esc(r.channel)}</span>` : ''}</h3><span class="mute">${esc(date(r.publishedAt))} · ${dev ? 'Under development' : 'Stable'}${inst ? ' · ' + fmt(inst.size) : ''}</span></div><div class="btns">${dlButtons(r)}</div></header>` +
        (dev ? '<p class="notice dev-note">Pre-release build for testing. Not for production use; it may be unstable.</p>' : '') +
        `<details class="req"><summary>Requirements for this version</summary>${reqHtml(reqFor(req, r.version))}</details>` +
        (feats.length ? `<h4 class="wn">\u2728 What's new <small>${feats.length} features</small></h4><div class="feat-tiles">${feats.slice(0, LIM).map(tile).join('')}</div>` + (more.length ? `<div class="feat-tiles more" hidden>${more.map(tile).join('')}</div><button type="button" class="show-more" data-n="${more.length}">Show ${more.length} more</button>` : '') : '<p class="mute">Maintenance release.</p>') + '</article>';
    };
    const render = (only) => { const l = list(); cl.innerHTML = l.length ? l.filter((r) => !only || r.version === only).map(card).join('') : '<p class="mute">' + (kindSel === 'stable' ? 'No stable releases yet.' : 'No pre-release builds are published right now.') + '</p>'; };
    if (tabs) {
      const n = { stable: all.filter((r) => r.channel === 'stable').length, dev: all.filter((r) => r.channel !== 'stable').length };
      tabs.querySelectorAll('button').forEach((b) => { b.querySelector('small').textContent = n[b.dataset.kind]; b.addEventListener('click', () => { kindSel = b.dataset.kind; tabs.querySelectorAll('button').forEach((x) => x.setAttribute('aria-selected', String(x === b))); fillFilter(); render(''); }); });
    }
    fillFilter(); render('');
    cl.addEventListener('click', (e) => { const b = e.target.closest('.show-more'); if (!b) return; const ul = b.previousElementSibling; ul.hidden = !ul.hidden; b.textContent = ul.hidden ? `Show ${b.dataset.n} more` : 'Show less'; });
    if (filter) filter.addEventListener('change', () => render(filter.value));
    if (location.hash && /^#v[\w.-]+$/.test(location.hash)) { const v = location.hash.slice(2), r = all.find((x) => x.version === v); if (r && r.channel !== 'stable' && tabs) tabs.querySelector('[data-kind="dev"]').click(); const t = document.getElementById(location.hash.slice(1)); if (t) setTimeout(() => t.scrollIntoView(), 100); }
  }).catch(() => { cl.innerHTML = '<p class="mute">The changelog is unavailable right now. Please try again shortly.</p>'; });

  // About page: team from data/team.json
  const team = $('#team');
  if (team) fetch(root + 'data/team.json', { cache: 'no-cache' }).then((r) => r.json()).then((d) => {
    const hue = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
    const initials = (n) => n.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
    team.innerHTML = (d.intro ? `<p class="sub">${esc(d.intro)}</p>` : '') + '<div class="team-grid">' + (d.members || []).map((m) => `<div class="member tilt"><div class="avatar av-${hue(m.name) % 8}">${esc(initials(m.name))}</div><h3>${esc(m.name)}</h3><p class="role">${esc(m.role || '')}</p><p class="mute">${esc(m.bio || '')}</p><p>${(m.links || []).map((l) => `<a class="chip-link" href="${esc(safeUrl(l.url))}" rel="noopener">${esc(l.label)}</a>`).join(' ')}</p></div>`).join('') + '</div>' +
      ((d.openRoles || []).length ? '<h3 class="gap">Join us</h3><div class="cards">' + d.openRoles.map((r) => `<div class="card tilt"><h3>${esc(r.title)}</h3><p>${esc(r.text)}</p></div>`).join('') + '</div>' : '');
  }).catch(() => { team.innerHTML = ''; });
})();
