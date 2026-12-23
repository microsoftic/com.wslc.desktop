// Zero-dependency static site builder.
//  - wraps src/pages/**/*.html in src/layout.html and expands {{> partial}} includes
//  - emits clean URLs: features.html -> /features/, docs/api.html -> /docs/api/ (no .html in addresses)
//  - copies assets and data (src/data -> dist/data), generates sitemap and the static release API
// Output uses only relative links (the 404 page uses SITE_BASE), so it runs unchanged on GitHub Pages and Azure Static Web Apps.
import fs from 'node:fs';
import path from 'node:path';
import { buildApi } from './build-api.mjs';

const root = path.resolve(import.meta.dirname, '..');
const src = path.join(root, 'src');
const out = path.join(root, 'dist');
const SITE_URL = (process.env.SITE_URL || 'https://microsoftic.github.io/com.wslc.desktop').replace(/\/$/, '');
const SITE_BASE = process.env.SITE_BASE || '/com.wslc.desktop/';

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.cpSync(path.join(src, 'assets'), path.join(out, 'assets'), { recursive: true });
fs.cpSync(path.join(src, 'data'), path.join(out, 'data'), { recursive: true });
fs.copyFileSync(path.join(src, 'assets', 'favicon.ico'), path.join(out, 'favicon.ico'));

const layout = fs.readFileSync(path.join(src, 'layout.html'), 'utf8');
const partials = Object.fromEntries(fs.readdirSync(path.join(src, 'partials')).map((f) => [f.replace(/\.html$/, ''), fs.readFileSync(path.join(src, 'partials', f), 'utf8')]));

const FEATURES = [
  ['features.html', 'Overview'], ['features/containers.html', 'Containers'], ['features/kubernetes.html', 'Kubernetes'], ['features/wsl.html', 'WSL distributions'],
  ['features/security-scanning.html', 'Security scanning'], ['features/ai-assistant.html', 'AI assistant'], ['features/observability.html', 'Observability'], ['features/themes.html', 'Themes']
];
const TOP = [['gallery.html', 'Gallery'], ['downloads.html', 'Download'], ['changelog.html', 'Changelog'], ['docs/index.html', 'Docs'], ['support.html', 'Support']];

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));

/** features.html -> features/index.html ; docs/api.html -> docs/api/index.html ; index.html and 404.html stay. */
const outRel = (rel) => (rel === 'index.html' || rel === '404.html' || rel.endsWith('/index.html') ? rel : rel.replace(/\.html$/, '/index.html'));
/** Clean address of a site-relative .html target: 'features.html' -> 'features/', 'docs/index.html' -> 'docs/', 'index.html' -> ''. */
const clean = (t) => (t === 'index.html' ? '' : t.endsWith('/index.html') ? t.slice(0, -10) : t.endsWith('.html') && t !== '404.html' ? t.slice(0, -5) + '/' : t);

/** Rewrites internal .html hrefs (root-based or relative to the source page) to clean, root-relative addresses. */
function fixLinks(html, srcRel) {
  return html.replace(/href="([^"]*)"/g, (m, val) => {
    if (/^(https?:|mailto:|#|\/|\{\{canonical)/.test(val) ) return m;
    let target = val.startsWith('{{root}}') ? val.slice(8) : path.posix.normalize(path.posix.join(path.posix.dirname(srcRel), val));
    const cut = target.search(/[#?]/); const tail = cut >= 0 ? target.slice(cut) : ''; if (cut >= 0) target = target.slice(0, cut);
    if (!target.endsWith('.html')) return m;
    return `href="{{root}}${clean(target)}${tail}"`;
  });
}

const nav = (srcRel) => {
  const cur = (h) => (srcRel === h || (h === 'docs/index.html' && srcRel.startsWith('docs/')) ? ' aria-current="page"' : '');
  const inFeatures = FEATURES.some(([h]) => h === srcRel);
  return `<a href="{{root}}index.html"${cur('index.html')}>Home</a>` +
    `<div class="dd"><button type="button" class="dd-btn" aria-haspopup="true" aria-expanded="false"${inFeatures ? ' aria-current="page"' : ''}>Features <span aria-hidden="true">&#9662;</span></button><div class="dd-menu">${FEATURES.map(([h, l]) => `<a href="{{root}}${h}"${cur(h)}>${l}</a>`).join('')}</div></div>` +
    TOP.map(([h, l]) => `<a href="{{root}}${h}"${cur(h)}>${l}</a>`).join('');
};

const pages = [];
for (const file of walk(path.join(src, 'pages'))) {
  const srcRel = path.relative(path.join(src, 'pages'), file).replace(/\\/g, '/');
  const raw = fs.readFileSync(file, 'utf8');
  const meta = /^<!--\s*title:\s*(.*?)\s*\|\s*desc:\s*(.*?)\s*-->/.exec(raw) || [];
  const dest = outRel(srcRel);
  const depth = dest.split('/').length - 1;
  const r = srcRel === '404.html' ? SITE_BASE : depth ? '../'.repeat(depth) : './';
  const expand = (s) => s.replace(/\{\{>\s*([\w-]+)\s*\}\}/g, (_, n) => { if (!(n in partials)) throw new Error(`Unknown partial ${n} in ${srcRel}`); return partials[n]; });
  const body = expand(raw.replace(/^<!--.*?-->\s*/, ''));
  const url = clean(dest);
  let html = layout
    .replaceAll('{{title}}', meta[1] || 'WSL Desktop')
    .replaceAll('{{desc}}', meta[2] || 'A Docker-Desktop-style app for WSL containers, WSL distributions and Kubernetes on Windows.')
    .replaceAll('{{nav}}', nav(srcRel))
    .replaceAll('{{canonical}}', `${SITE_URL}/${url}`)
    .replace('{{content}}', () => body);
  html = fixLinks(html, srcRel).replaceAll('{{root}}', r);
  const target = path.join(out, dest);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, html);
  pages.push(url);
}

fs.writeFileSync(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml\n`);
fs.writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.filter((p) => p !== '404.html').map((p) => `  <url><loc>${SITE_URL}/${p}</loc></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(out, '.nojekyll'), '');

// Plain-text product summary for AI agents (also what the Agent view of every page is based on)
const titleOf = (f) => { const m = /^<!--\s*title:\s*(.*?)\s*\|\s*desc:\s*(.*?)\s*-->/.exec(fs.readFileSync(f, 'utf8')); return m ? [m[1], m[2]] : ['', '']; };
const lines = ['# WSL Desktop', '', '> A Windows app to manage WSLC containers, WSL distributions and Kubernetes, with live dashboards, security scanning and an AI assistant. Made with love in India by Vikash (Microsoftic).', '', '## Pages', ''];
for (const file of walk(path.join(src, 'pages')).sort()) {
  const srcRel = path.relative(path.join(src, 'pages'), file).replace(/\\/g, '/'); if (srcRel === '404.html') continue;
  const [t, d] = titleOf(file); lines.push(`- [${t}](${SITE_URL}/${clean(outRel(srcRel))}): ${d}`);
}
lines.push('', '## Facts', '', '- Platform: Windows 10 22H2+ and Windows 11, x64 and ARM64', '- Installer: one signed NSIS installer with SHA-256 checksums', '- Updates: stable channel updates automatically from the official release feed', '- AI providers: GitHub Copilot, Microsoft Copilot, Azure OpenAI / Foundry, Foundry Local, Gemini and a custom endpoint', '- Themes: iOS Glass, Docker, Material and Windows 11 (light and dark)', '');
fs.writeFileSync(path.join(out, 'llms.txt'), lines.join('\n'));

await buildApi(out);
console.log(`Built ${pages.length} pages (clean URLs) and the release API into dist/`);
