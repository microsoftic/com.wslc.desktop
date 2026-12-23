// Zero-dependency static site builder: wraps src/pages/**/*.html in src/layout.html, expands {{> partial}} includes,
// copies assets and generates the release API. Output goes to dist/ and uses only relative links, so it runs unchanged on
// GitHub Pages and Azure Static Web Apps.
import fs from 'node:fs';
import path from 'node:path';
import { buildApi } from './build-api.mjs';

const root = path.resolve(import.meta.dirname, '..');
const src = path.join(root, 'src');
const out = path.join(root, 'dist');
const SITE_URL = process.env.SITE_URL || 'https://microsoftic.github.io/com.wslc.desktop';

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.cpSync(path.join(src, 'assets'), path.join(out, 'assets'), { recursive: true });
fs.copyFileSync(path.join(src, 'assets', 'favicon.ico'), path.join(out, 'favicon.ico'));

const layout = fs.readFileSync(path.join(src, 'layout.html'), 'utf8');
const partials = Object.fromEntries(fs.readdirSync(path.join(src, 'partials')).map((f) => [f.replace(/\.html$/, ''), fs.readFileSync(path.join(src, 'partials', f), 'utf8')]));

const PRODUCT = [
  ['features.html', 'Overview'], ['features/containers.html', 'Containers'], ['features/kubernetes.html', 'Kubernetes'], ['features/wsl.html', 'WSL distributions'],
  ['features/security-scanning.html', 'Security scanning'], ['features/ai-assistant.html', 'AI assistant'], ['features/observability.html', 'Observability'], ['features/themes.html', 'Themes']
];
const TOP = [['gallery.html', 'Gallery'], ['downloads.html', 'Download'], ['docs/index.html', 'Docs'], ['releases.html', 'Releases'], ['support.html', 'Support']];

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

const nav = (rel, r) => {
  const cur = (href) => (rel === href || (href === 'docs/index.html' && rel.startsWith('docs/')) ? ' aria-current="page"' : '');
  const inProduct = PRODUCT.some(([h]) => h === rel);
  return `<a href="${r}index.html"${cur('index.html')}>Home</a>` +
    `<div class="dd"><button type="button" class="dd-btn" aria-haspopup="true" aria-expanded="false"${inProduct ? ' aria-current="page"' : ''}>Product <span aria-hidden="true">&#9662;</span></button><div class="dd-menu">${PRODUCT.map(([h, l]) => `<a href="${r}${h}"${cur(h)}>${l}</a>`).join('')}</div></div>` +
    TOP.map(([h, l]) => `<a href="${r}${h}"${cur(h)}>${l}</a>`).join('');
};

const pages = [];
for (const file of walk(path.join(src, 'pages'))) {
  const rel = path.relative(path.join(src, 'pages'), file).replace(/\\/g, '/');
  const raw = fs.readFileSync(file, 'utf8');
  const meta = /^<!--\s*title:\s*(.*?)\s*\|\s*desc:\s*(.*?)\s*-->/.exec(raw) || [];
  const depth = rel.split('/').length - 1;
  const r = depth ? '../'.repeat(depth) : './';
  const expand = (s) => s.replace(/\{\{>\s*([\w-]+)\s*\}\}/g, (_, n) => { if (!(n in partials)) throw new Error(`Unknown partial ${n} in ${rel}`); return partials[n]; });
  const body = expand(raw.replace(/^<!--.*?-->\s*/, ''));
  const html = layout
    .replaceAll('{{title}}', meta[1] || 'WSL Desktop')
    .replaceAll('{{desc}}', meta[2] || 'A Docker-Desktop-style app for WSL containers, WSL distributions and Kubernetes on Windows.')
    .replaceAll('{{nav}}', nav(rel, r))
    .replaceAll('{{canonical}}', `${SITE_URL}/${rel}`)
    .replace('{{content}}', () => body)
    .replaceAll('{{root}}', r);
  const dest = path.join(out, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, html);
  pages.push(rel);
}

fs.writeFileSync(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml\n`);
fs.writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.filter((p) => p !== '404.html').map((p) => `  <url><loc>${SITE_URL}/${p}</loc></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(out, '.nojekyll'), '');

await buildApi(out);
console.log(`Built ${pages.length} pages and the release API into dist/`);
