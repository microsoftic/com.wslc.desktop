'use strict';
/* Human / Agent mode.
   Human: the designed site. Agent: the same page as plain markdown (like llms.txt), with a copy button.
   Auto-detect: ?mode=agent|human wins, then a saved choice, then automation/AI user agents are shown the agent view. */
(function () {
  const root = document.documentElement;
  const view = document.getElementById('agent-view'), pre = document.getElementById('agent-text');
  const radios = Array.from(document.querySelectorAll('.mode-toggle button'));
  if (!view || !pre) return;

  const AGENT_UA = /bot|crawl|spider|slurp|gpt|chatgpt|openai|claude|anthropic|perplexity|gemini|bard|copilot|cohere|mistral|bytespider|headless|phantom|puppeteer|playwright|selenium|curl|wget|python-requests|httpx|axios|node-fetch|go-http|java\//i;
  const qs = new URLSearchParams(location.search).get('mode');
  const detect = () => {
    if (qs === 'agent' || qs === 'human') return qs;
    let saved = ''; try { saved = localStorage.getItem('site-mode') || ''; } catch (e) { /* storage blocked */ }
    if (saved === 'agent' || saved === 'human') return saved;
    return (navigator.webdriver || AGENT_UA.test(navigator.userAgent || '')) ? 'agent' : 'human';
  };

  const abs = (h) => { try { return new URL(h, location.href).href; } catch (e) { return h; } };
  const SKIP = /^(SCRIPT|STYLE|SVG|NOSCRIPT|BUTTON|SELECT|OPTION|INPUT|TEXTAREA|IFRAME)$/;
  const hidden = (el) => el.hidden || el.getAttribute('aria-hidden') === 'true' || el.classList.contains('marquee') || el.classList.contains('lightbox');
  const clean = (s) => s.replace(/\s+/g, ' ').trim();

  function inline(n) {
    if (n.nodeType === 3) return n.nodeValue;
    if (n.nodeType !== 1 || hidden(n) || SKIP.test(n.tagName)) return '';
    const kids = () => Array.from(n.childNodes).map(inline).join('');
    switch (n.tagName) {
      case 'A': { const t = clean(kids()); return t ? `[${t}](${abs(n.getAttribute('href') || '')})` : ''; }
      case 'CODE': return '`' + n.textContent + '`';
      case 'B': case 'STRONG': return '**' + (n.dataset.count || clean(kids())) + '** ';
      case 'EM': case 'I': return kids();
      case 'IMG': return n.alt ? `[Screenshot: ${n.alt}]` : '';
      case 'BR': return ' ';
      case 'DIV': case 'P': case 'H1': case 'H2': case 'H3': case 'H4': case 'LI': return ' ' + kids() + ' ';
      default: return kids();
    }
  }

  function block(n, out) {
    if (n.nodeType === 3) { const t = clean(n.nodeValue); if (t) out.push(t); return; }
    if (n.nodeType !== 1 || hidden(n)) return;
    const tag = n.tagName;
    if (SKIP.test(tag)) return;
    if (/^H[1-6]$/.test(tag)) { const t = clean(inline(n)); if (t) out.push('\n' + '#'.repeat(+tag[1]) + ' ' + t + '\n'); return; }
    if (tag === 'P') { const t = clean(inline(n)); if (t) out.push(t + '\n'); return; }
    if (tag === 'UL' || tag === 'OL') { Array.from(n.children).forEach((li, i) => { if (!hidden(li)) { const t = clean(inline(li)); if (t) out.push((tag === 'OL' ? `${i + 1}. ` : '- ') + t); } }); out.push(''); return; }
    if (tag === 'PRE') { out.push('```\n' + n.textContent.replace(/\n$/, '') + '\n```\n'); return; }
    if (tag === 'TABLE') {
      const rows = Array.from(n.querySelectorAll('tr')).map((tr) => Array.from(tr.children).map((c) => clean(inline(c)).replace(/\|/g, '/')));
      if (rows.length) { out.push('| ' + rows[0].join(' | ') + ' |'); out.push('| ' + rows[0].map(() => '---').join(' | ') + ' |'); rows.slice(1).forEach((r) => out.push('| ' + r.join(' | ') + ' |')); out.push(''); }
      return;
    }
    if (tag === 'DL') { Array.from(n.children).forEach((d) => { const k = clean(inline(d.querySelector('dt') || d)), v = clean(inline(d.querySelector('dd') || d)); if (k || v) out.push(`- ${k}: ${v}`); }); out.push(''); return; }
    if (tag === 'FIGURE') { const im = n.querySelector('img'); const cap = n.querySelector('figcaption'); if (im && im.alt) out.push(`[Screenshot: ${im.alt}${cap ? ' - ' + clean(cap.textContent) : ''}]\n`); return; }
    if (tag === 'IMG') { if (n.alt) out.push(`[Screenshot: ${n.alt}]\n`); return; }
    if (tag === 'DETAILS') { const s = n.querySelector('summary'); if (s) out.push('\n### ' + clean(inline(s)) + '\n'); Array.from(n.children).forEach((c) => c.tagName !== 'SUMMARY' && block(c, out)); return; }
    if (tag === 'A' && !n.children.length) { const t = clean(inline(n)); if (t) out.push(t + '\n'); return; }
    // Containers: recurse; leaf-ish elements with only inline text become a paragraph.
    const hasBlock = Array.from(n.children).some((c) => /^(DIV|SECTION|ARTICLE|P|UL|OL|TABLE|PRE|H[1-6]|FIGURE|DL|DETAILS|HEADER|ASIDE|NAV)$/.test(c.tagName));
    if (!hasBlock && n.children.length + n.childNodes.length) { const t = clean(inline(n)); if (t) out.push(t + '\n'); return; }
    Array.from(n.childNodes).forEach((c) => block(c, out));
  }

  const toMarkdown = () => {
    const main = document.getElementById('main'), out = [];
    out.push('# ' + document.title.replace(/\s*·\s*WSL Desktop$/, '') + ' - WSL Desktop');
    const desc = document.querySelector('meta[name=description]'); if (desc) out.push('\n> ' + desc.content + '\n');
    out.push('Navigation:');
    document.querySelectorAll('#nav a[href], .foot a[href]').forEach((a) => { const t = clean(a.textContent); if (t) { const line = `- [${t}](${abs(a.getAttribute('href'))})`; if (!out.includes(line)) out.push(line); } });
    out.push('');
    if (main) Array.from(main.children).forEach((c) => block(c, out));
    out.push('\n---\nMade with love in India | Vikash\nPlain-text product summary for agents: ' + abs('llms.txt'));
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  };

  let timer = 0, mo = null, raw = '';
  const span = (cls, text) => { const s = document.createElement('span'); s.className = cls; s.textContent = text; return s; };
  // Light markdown highlighting built from DOM nodes (no innerHTML), coloured by the active theme
  const highlight = (md) => {
    const frag = document.createDocumentFragment(); let fence = false;
    md.split('\n').forEach((line, idx, all) => {
      const add = (n) => frag.appendChild(typeof n === 'string' ? document.createTextNode(n) : n);
      if (/^```/.test(line)) { fence = !fence; add(span('md-code', line)); }
      else if (fence) add(span('md-code', line));
      else if (/^#\s/.test(line)) add(span('md-h', line));
      else if (/^#{2,6}\s/.test(line)) add(span('md-h2', line));
      else if (/^>\s?/.test(line)) add(span('md-q', line));
      else {
        let rest = line; const b = /^(\s*(?:-|\d+\.)\s)/.exec(rest); if (b) { add(span('md-b', b[1])); rest = rest.slice(b[1].length); }
        const re = /\[([^\]]+)\]\(([^)\s]+)\)/g; let last = 0, m;
        while ((m = re.exec(rest))) { if (m.index > last) add(rest.slice(last, m.index)); add(span('md-lt', '[' + m[1] + ']')); add(span('md-url', '(' + m[2] + ')')); last = re.lastIndex; }
        if (last < rest.length) add(rest.slice(last));
      }
      if (idx < all.length - 1) add('\n');
    });
    return frag;
  };
  const render = () => { raw = toMarkdown(); pre.textContent = ''; pre.appendChild(highlight(raw)); };
  // The switch is docked in a toolbar (header, or the agent card) so it never floats over page content
  const toggle = document.querySelector('.mode-toggle'), menu = document.querySelector('.top .menu');
  const dock = (mode) => { if (mode === 'agent') view.querySelector('.agent-bar').insertBefore(toggle, view.querySelector('.agent-copy')); else if (menu) menu.parentNode.insertBefore(toggle, menu); toggle.classList.add('docked'); };
  const set = (mode, persist) => {
    root.setAttribute('data-mode', mode);
    dock(mode);
    radios.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.mode === mode)));
    view.hidden = mode !== 'agent';
    if (persist) { try { localStorage.setItem('site-mode', mode); } catch (e) { /* storage blocked */ } try { const u = new URL(location.href); if (mode === 'agent') u.searchParams.set('mode', 'agent'); else u.searchParams.delete('mode'); history.replaceState(null, '', u); } catch (e) { /* ignore */ } }
    if (mode === 'agent') {
      render(); window.scrollTo(0, 0);
      // Release data and the team load after first paint; keep the text in sync.
      if (!mo) { mo = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(render, 350); }); mo.observe(document.getElementById('main'), { childList: true, subtree: true, characterData: true }); }
    } else if (mo) { mo.disconnect(); mo = null; }
  };
  radios.forEach((b) => b.addEventListener('click', () => set(b.dataset.mode, true)));
  const copy = view.querySelector('.agent-copy');
  if (copy) copy.addEventListener('click', () => { const t = raw || pre.textContent; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { copy.textContent = 'Copied'; setTimeout(() => (copy.textContent = 'Copy'), 1500); }).catch(() => { const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }); });

  set(detect(), false);
})();
