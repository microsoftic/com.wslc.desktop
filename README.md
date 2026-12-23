# WSL Desktop: website, docs and releases

Public home of **WSL Desktop**, a Windows app for WSLC containers, WSL distributions and Kubernetes.

- **Website:** https://microsoftic.github.io/com.wslc.desktop/
- **Downloads:** [Releases](../../releases) (signed installers, `latest.yml`, `SHA256SUMS.txt`)
- **Release API:** `/api/v1/releases.json`, `/api/v1/latest.json`, `/api/v1/update.json` (see the Docs > Release API page)

## What lives here
| Path | Purpose |
| --- | --- |
| `src/pages/` | Site pages (home, features/*, gallery, downloads, install, releases, docs/*, support, roadmap, about, privacy, FAQ), HTML fragments wrapped by `src/layout.html` |
| `src/partials/` | Reusable blocks included with `{{> name}}` |
| `src/assets/` | CSS (`site.css`, `fx.css` 3D and motion, `themes.css` the eight app themes, `live.css` mouse effects, ticker, Human/Agent view and the Pip mascot), JS (`site.js`, `releases.js` release data, `fx.js` 3D scene, tilt, showcase, coverflow, `live.js` mouse effects and typed headline, `agent.js` Human/Agent mode, `mascot.js` Pip), images and real app screenshots in `img/shots/` |

## Human and Agent modes
A toggle at the left edge switches between the designed site (Human) and the same page as plain markdown with a copy button (Agent). `?mode=agent` or `?mode=human` forces a mode; otherwise a saved choice wins, then automation and AI user agents are shown Agent mode automatically. `llms.txt` is generated at build time as a product summary for agents.

## Pip, the guide mascot
Pip is an original penguin SVG (`mascot.js`) with eyes that follow the mouse. Click Pip for a page tour (home), the "how do I use WSL Desktop" steps and shortcuts; Pip also gives a one-time tip per page per session. Tour steps and tips are plain arrays at the top of `mascot.js`.
| `scripts/build.mjs` | Zero-dependency static builder, outputs `dist/` |
| `scripts/build-api.mjs` | Generates the static release API from GitHub Releases |
| `.github/workflows/pages.yml` | Deploys to GitHub Pages on push, release and hourly |

The application source is **private**. Stable builds are published here automatically by the private repository's release workflow after the signature and checksum checks pass.

## Develop
```powershell
npm run serve   # builds into dist/ and serves http://127.0.0.1:8080
```
Requires Node 20+. Set `GITHUB_TOKEN` to avoid API rate limits when building the release API locally.

## Content you can edit without touching code
| File | Purpose |
| --- | --- |
| `src/data/team.json` | People shown on the About page (name, role, bio, links) and open roles |
| `src/data/requirements.json` | System requirements: `default` applies to every version, `versions["x.y.z"]` overrides or adds notes for one version |
| `src/assets/img/shots/` | Real application screenshots (remove personal data before adding new ones) |

Releases, the changelog and version history are read live from this repository's GitHub Releases, so publishing a release updates the site without a code change; the `pages` workflow also rebuilds on every release event and hourly. Addresses are clean (`/changelog/`, no `.html`).

## Hosting
GitHub Pages now (Settings > Pages > Source: GitHub Actions). Output is static with relative links and a strict CSP, so it deploys unchanged to Azure Static Web Apps later (`app_location: dist`, no build).

## Security
See [SECURITY.md](SECURITY.md).
