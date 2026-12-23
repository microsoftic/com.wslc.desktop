// Generates the public, read-only release API as static JSON from the GitHub Releases of this (public) repository.
//   api/v1/releases.json  all published releases (newest first)
//   api/v1/latest.json    latest stable release with per-file SHA-256 checksums
//   api/v1/update.json    minimal update descriptor used by clients to compare versions
// Only data already public in this repository's releases is exposed; no tokens are needed or embedded.
import fs from 'node:fs';
import path from 'node:path';

const REPO = process.env.GITHUB_REPOSITORY || 'microsoftic/com.wslc.desktop';
const TOKEN = process.env.GITHUB_TOKEN || '';

async function gh(url, accept = 'application/vnd.github+json') {
  const headers = { Accept: accept, 'User-Agent': 'wslc-desktop-site', 'X-GitHub-Api-Version': '2022-11-28' };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  const r = await fetch(url, { headers });
  if (!r.ok) throw new Error(`${url} -> HTTP ${r.status}`);
  return r;
}

const kindOf = (n) => (/\.exe$/i.test(n) ? 'installer' : /\.blockmap$/i.test(n) ? 'blockmap' : /\.ya?ml$/i.test(n) ? 'updater-manifest' : /SHA256SUMS/i.test(n) ? 'checksums' : 'file');
const archOf = (n) => (/arm64/i.test(n) ? 'arm64' : /x64/i.test(n) ? 'x64' : undefined);

async function checksums(rel) {
  const a = (rel.assets || []).find((x) => /^SHA256SUMS\.txt$/i.test(x.name));
  if (!a) return {};
  try {
    const t = await (await gh(a.browser_download_url, 'application/octet-stream')).text();
    return Object.fromEntries(t.split(/\r?\n/).map((l) => l.trim().match(/^([a-f0-9]{64})\s+\*?(.+)$/i)).filter(Boolean).map((m) => [m[2], m[1].toLowerCase()]));
  } catch { return {}; }
}

export async function buildApi(outDir) {
  const dir = path.join(outDir, 'api', 'v1');
  fs.mkdirSync(dir, { recursive: true });
  let list = [];
  try { list = await (await gh(`https://api.github.com/repos/${REPO}/releases?per_page=50`)).json(); } catch (e) { console.warn('Release API unavailable, writing an empty list:', e.message); }
  const releases = [];
  for (const r of list.filter((x) => !x.draft)) {
    const sums = await checksums(r);
    const channel = (/-(alpha|beta|gamma)\./.exec(String(r.tag_name)) || [])[1] || 'stable';
    releases.push({
      version: String(r.tag_name).replace(/^v/, ''), tag: r.tag_name, channel, name: r.name, publishedAt: r.published_at, prerelease: !!r.prerelease, url: r.html_url, notes: r.body || '',
      assets: (r.assets || []).map((a) => ({ name: a.name, kind: kindOf(a.name), arch: archOf(a.name), size: a.size, url: a.browser_download_url, sha256: sums[a.name] }))
    });
  }
  const generated = new Date().toISOString();
  const latest = releases.find((r) => !r.prerelease) || null;
  fs.writeFileSync(path.join(dir, 'releases.json'), JSON.stringify({ schema: 1, generated, repo: REPO, releases }, null, 2));
  fs.writeFileSync(path.join(dir, 'latest.json'), JSON.stringify({ schema: 1, generated, repo: REPO, latest }, null, 2));
  fs.writeFileSync(path.join(dir, 'update.json'), JSON.stringify({ schema: 1, generated, channel: 'stable', version: latest && latest.version, publishedAt: latest && latest.publishedAt, url: latest && latest.url, installers: latest ? latest.assets.filter((a) => a.kind === 'installer') : [] }, null, 2));
  return { latest, releases };
}
