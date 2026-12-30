// Zero-dependency static site builder.
//  - wraps src/pages/**/*.html in src/layout.html and expands {{> partial}} includes
//  - emits clean URLs: features.html -> /features/, docs/api.html -> /docs/api/ (no .html in addresses)
//  - cache-busting: every local CSS/JS/image reference gets ?v=<content hash>, so users always get changed files
//  - SEO: canonical, Open Graph/Twitter tags, JSON-LD (WebSite, SoftwareApplication, Breadcrumbs, FAQ), sitemap with lastmod, manifest
//  - copies assets and data, generates llms.txt and the static release API
// Address is configurable: SITE_URL (public address), SITE_BASE (path prefix, for the 404 page) and CUSTOM_DOMAIN (writes CNAME).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { buildApi } from './build-api.mjs';

const root = path.resolve(import.meta.dirname, '..');
const src = path.join(root, 'src');
const out = path.join(root, 'dist');
const CUSTOM_DOMAIN = (process.env.CUSTOM_DOMAIN || '').trim();
const SITE_URL = (process.env.SITE_URL || (CUSTOM_DOMAIN ? `https://${CUSTOM_DOMAIN}` : 'https://microsoftic.github.io/com.wslc.desktop')).replace(/\/$/, '');
const SITE_BASE = process.env.SITE_BASE || (new URL(SITE_URL).pathname.replace(/\/?$/, '/'));
const NOW = new Date().toISOString();

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.cpSync(path.join(src, 'assets'), path.join(out, 'assets'), { recursive: true });
fs.cpSync(path.join(src, 'data'), path.join(out, 'data'), { recursive: true });
fs.copyFileSync(path.join(src, 'assets', 'favicon.ico'), path.join(out, 'favicon.ico'));
if (CUSTOM_DOMAIN) fs.writeFileSync(path.join(out, 'CNAME'), CUSTOM_DOMAIN + '\n');

// Release data first (also gives the current version for structured data)
const { latest } = await buildApi(out);

const layout = fs.readFileSync(path.join(src, 'layout.html'), 'utf8');
const partials = Object.fromEntries(fs.readdirSync(path.join(src, 'partials')).map((f) => [f.replace(/\.html$/, ''), fs.readFileSync(path.join(src, 'partials', f), 'utf8')]));

const FEATURES = [
  ['features.html', 'Overview'], ['features/containers.html', 'Containers'], ['features/kubernetes.html', 'Kubernetes'], ['features/wsl.html', 'WSL distributions'],
  ['features/security-scanning.html', 'Security scanning'], ['features/projects.html', 'Projects'], ['features/optimizer.html', 'Optimizer'], ['features/ai-assistant.html', 'AI assistant'], ['features/observability.html', 'Observability'], ['features/themes.html', 'Themes']
];
const TOP = [['gallery.html', 'Gallery'], ['compare.html', 'Compare'], ['downloads.html', 'Download'], ['changelog.html', 'Changelog'], ['docs/index.html', 'Docs'], ['support.html', 'Support']];

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const outRel = (rel) => (rel === 'index.html' || rel === '404.html' || rel.endsWith('/index.html') ? rel : rel.replace(/\.html$/, '/index.html'));
const clean = (t) => (t === 'index.html' ? '' : t.endsWith('/index.html') ? t.slice(0, -10) : t.endsWith('.html') && t !== '404.html' ? t.slice(0, -5) + '/' : t);

function fixLinks(html, srcRel) {
  return html.replace(/href="([^"]*)"/g, (m, val) => {
    if (/^(https?:|mailto:|#|\/|\{\{canonical)/.test(val)) return m;
    let target = val.startsWith('{{root}}') ? val.slice(8) : path.posix.normalize(path.posix.join(path.posix.dirname(srcRel), val));
    const cut = target.search(/[#?]/); const tail = cut >= 0 ? target.slice(cut) : ''; if (cut >= 0) target = target.slice(0, cut);
    if (!target.endsWith('.html')) return m;
    return `href="{{root}}${clean(target)}${tail}"`;
  });
}

// ?v=<hash> on every local asset so changed CSS/JS/images are never served from a stale browser cache
const hashes = new Map();
const hashOf = (rel) => {
  if (hashes.has(rel)) return hashes.get(rel);
  const f = path.join(out, rel); let h = '';
  if (fs.existsSync(f)) h = crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 10);
  hashes.set(rel, h); return h;
};
const bust = (html) => html.replace(/(href|src)="([^"]*?)((?:assets\/[^"?#]+)|(?:favicon\.ico))"/g, (m, attr, pre, rel) => { const h = hashOf(rel); return h ? `${attr}="${pre}${rel}?v=${h}"` : m; });

const nav = (srcRel) => {
  const cur = (h) => (srcRel === h || (h === 'docs/index.html' && srcRel.startsWith('docs/')) || (h === 'compare.html' && srcRel.startsWith('compare/')) ? ' aria-current="page"' : '');
  const inFeatures = FEATURES.some(([h]) => h === srcRel);
  return `<a href="{{root}}index.html"${cur('index.html')}>Home</a>` +
    `<div class="dd"><button type="button" class="dd-btn" aria-haspopup="true" aria-expanded="false"${inFeatures ? ' aria-current="page"' : ''}>Features <span aria-hidden="true">&#9662;</span></button><div class="dd-menu">${FEATURES.map(([h, l]) => `<a href="{{root}}${h}"${cur(h)}>${l}</a>`).join('')}</div></div>` +
    TOP.map(([h, l]) => `<a href="{{root}}${h}"${cur(h)}>${l}</a>`).join('');
};

// ---- Structured data (JSON-LD) ----
const ld = (o) => `  <script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const ORG = { '@type': 'Organization', name: 'Microsoftic', url: SITE_URL + '/', logo: `${SITE_URL}/assets/img/logo.png` };
const SHOTS = ['home', 'containers', 'stats', 'images', 'networks', 'security', 'ai', 'kubernetes'].map((n) => `${SITE_URL}/assets/img/shots/${n}.jpg`);
const app = () => ({
  '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'WSL Desktop', applicationCategory: 'DeveloperApplication', operatingSystem: 'Windows 10, Windows 11',
  description: 'A Windows app to manage WSLC containers, WSL distributions and Kubernetes, with live dashboards, security scanning and an AI assistant.',
  url: SITE_URL + '/', image: SHOTS[0], screenshot: SHOTS, author: ORG, publisher: ORG, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  featureList: ['WSLC containers, images, builds and compose', 'WSL distribution management', 'Local Kubernetes with k3s', 'Security scanning with Defender, Trivy and ClamAV', 'AI assistant with GitHub Copilot, Microsoft Copilot, Azure OpenAI and Foundry Local', 'Observability export (OTLP)', 'Eight themes'],
  ...(latest ? { softwareVersion: latest.version, datePublished: latest.publishedAt, downloadUrl: (latest.assets.find((a) => a.kind === 'installer') || {}).url || undefined } : {})
});
const crumbs = (url, title) => {
  const segs = url.split('/').filter(Boolean); const names = { features: 'Features', docs: 'Documentation', compare: 'Compare' };
  const items = [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL + '/' }];
  segs.forEach((s, i) => items.push({ '@type': 'ListItem', position: i + 2, name: i === segs.length - 1 ? title : (names[s] || s), item: `${SITE_URL}/${segs.slice(0, i + 1).join('/')}/` }));
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items };
};
const faq = (body) => {
  const qa = [...body.matchAll(/<details[^>]*>\s*<summary>(.*?)<\/summary>\s*<p>(.*?)<\/p>/gs)].map((m) => ({ '@type': 'Question', name: m[1].replace(/<[^>]+>/g, ''), acceptedAnswer: { '@type': 'Answer', text: m[2].replace(/<[^>]+>/g, '').replace(/&rarr;/g, '->').replace(/&amp;/g, '&') } }));
  return qa.length ? { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa } : null;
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
  const url = clean(dest); const title = meta[1] || 'WSL Desktop';
  const data = [];
  if (srcRel === 'index.html') data.push({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'WSL Desktop', url: SITE_URL + '/', publisher: ORG, description: meta[2] }, app());
  else if (srcRel === 'downloads.html') data.push(app());
  if (srcRel !== 'index.html' && srcRel !== '404.html') data.push(crumbs(url, title));
  if (srcRel === 'faq.html') { const f = faq(body); if (f) data.push(f); }
  let html = layout
    .replaceAll('{{title}}', title)
    .replaceAll('{{desc}}', meta[2] || 'A Windows app for WSL containers, WSL distributions and Kubernetes.')
    .replaceAll('{{robots}}', srcRel === '404.html' ? 'noindex,follow' : 'index,follow,max-image-preview:large,max-snippet:-1')
    .replaceAll('{{siteurl}}', SITE_URL)
    .replaceAll('{{jsonld}}', data.map(ld).join('\n'))
    .replaceAll('{{nav}}', nav(srcRel))
    .replaceAll('{{canonical}}', `${SITE_URL}/${url}`)
    .replace('{{content}}', () => body);
  html = bust(fixLinks(html, srcRel).replaceAll('{{root}}', r));
  const target = path.join(out, dest);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, html);
  pages.push(url);
}

fs.writeFileSync(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
fs.writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.filter((p) => p !== '404.html').map((p) => `  <url><loc>${SITE_URL}/${p}</loc><lastmod>${NOW.slice(0, 10)}</lastmod><priority>${p === '' ? '1.0' : /^(downloads|features|changelog)\/?$/.test(p) ? '0.9' : '0.7'}</priority></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(out, 'site.webmanifest'), JSON.stringify({ name: 'WSL Desktop', short_name: 'WSL Desktop', description: 'Manage WSLC containers, WSL distributions and Kubernetes on Windows.', start_url: SITE_BASE, scope: SITE_BASE, display: 'browser', background_color: '#0b0f1f', theme_color: '#0b0f1f', icons: [{ src: 'assets/img/logo.png', type: 'image/png', sizes: 'any' }] }, null, 2));
fs.writeFileSync(path.join(out, '.nojekyll'), '');

// Plain-text product summary for AI agents
const titleOf = (f) => { const m = /^<!--\s*title:\s*(.*?)\s*\|\s*desc:\s*(.*?)\s*-->/.exec(fs.readFileSync(f, 'utf8')); return m ? [m[1], m[2]] : ['', '']; };
const lines = ['# WSL Desktop', '', '> A Windows app to manage WSLC containers, WSL distributions and Kubernetes, with live dashboards, security scanning and an AI assistant. Made with love in India by Vikash (Microsoftic).', '', ...(latest ? [`Latest stable version: ${latest.version}`, ''] : []), '## Pages', ''];
for (const file of walk(path.join(src, 'pages')).sort()) {
  const srcRel = path.relative(path.join(src, 'pages'), file).replace(/\\/g, '/'); if (srcRel === '404.html') continue;
  const [t, d] = titleOf(file); lines.push(`- [${t}](${SITE_URL}/${clean(outRel(srcRel))}): ${d}`);
}
lines.push('', '## Facts', '', '- Platform: Windows 10 22H2+ and Windows 11, x64 and ARM64', '- Installer: one signed NSIS installer with SHA-256 checksums', '- Updates: stable channel updates automatically from the official release feed', '- AI providers: GitHub Copilot, Microsoft Copilot, Azure OpenAI / Foundry, Foundry Local, Gemini and a custom endpoint', '- Themes: Prism, Tide, Nebula and Slate (light and dark)', '');
fs.writeFileSync(path.join(out, 'llms.txt'), lines.join('\n'));

console.log(`Built ${pages.length} pages (clean URLs, hashed assets, JSON-LD) for ${SITE_URL}/`);
