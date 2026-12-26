# memelser Portfolio · Vue 3 + TypeScript + Cloudflare

Personal portfolio of **memelser / nglmercer** — web, desktop and multiplatform
developer from Perú. The site has four tabbed sections
(home, projects, blog, about), ten locales, five themes, an interactive audio comparison, a GitHub activity observatory, a project explorer and a
reading-list blog.

Deployed as a Cloudflare Worker via the [Void SDK](https://void.cloud/guide/quickstart).

## Stack

- **Vue 3 + TypeScript** (SFCs), **vue-router** (`?view=` / `?post=` URLs),
  **vue-i18n** (10 locales), Web Audio and Canvas for the audio demo
- **Vite + Void SDK** (`voidPlugin`), Cloudflare Workers target
- **GitHub data**: daily-synced snapshot — REST fetch → KV cache → bundled JSON fallback

## Layout

- `index.html` — mounts `#app`, loads `src/main.ts`
- `src/` — `App.vue`, `views/PortfolioView.vue`, `components/` (sections and project previews),
  `composables/` (theme, language, GitHub store, contributions scene, portrait tilt),
  `core/` (routing, i18n helpers, theme, activity ranges),
  `contributions/` (previous 3D experiment, excluded from the live bundle),
  `motion/` (GSAP helpers), `locales/` (per-module dictionaries merged in
  `translations.ts`), `router/`, `i18n/`, `types.ts`
- `routes/api/github.ts` — serves the KV snapshot, falls back to the bundle
- `crons/daily-github.ts` — 06:00 UTC refresh into KV (7-day TTL)
- `scripts/` — `sync-github-data.ts` CLI + `lib/github.ts` aggregation
  (preserves curated demo links, carries contribution history forward)
- `public/` — avatars, `project-frame.html` (repo preview, API-first),
  `github-data.json` (bundled fallback snapshot)
- `env.ts` — optional `GITHUB_TOKEN`, default `GITHUB_USER`

## Development

Requires Node.js ≥ 24.21.0.

```sh
npm ci
npm run dev        # http://localhost:5173 (or: bun run dev)
```

## GitHub data

```sh
GITHUB_TOKEN=ghp_... npm run github:sync   # refresh the bundled snapshot
void secret put GITHUB_TOKEN               # enable the automatic daily cron
npm run deploy                               # publish memelser-portfolio
```

Unauthenticated sync works (60 req/hour); a token raises it to 5,000/hour.
The sync combines public REST data with the public contribution calendar.
An incomplete calendar preserves the previous history and its original date.

## Project previews

Edit `src/data/portfolio.ts` and the locale dictionaries to add a project.
Use the GitHub owner when it differs from nglmercer. Set a verified demo URL
separately from registry and repository links. Each entry has an image, video,
illustration or example. The first three also appear on the home page.

The local files in `public/work/` come from the following projects.

- TikTools and VizePress use captures of their public GitHub Pages demos.
- Subtitle Overlay, WebDeck, SonicBoom, BC-250 Cooling Lab and freellmapiV2
  use their documentation screenshots. qpwgraph-rs supplies its demo video.
- The English and Spanish FLACs come from the nnnoiseless tour
  (`web/public/tour/{en,es}/examples/before.flac`). Each contains two
  aligned four-second takes. Web Audio switches between them without restarting.
  The animated ribbon illustrates the filter and responds to the sample level.
- Figtree is bundled under the SIL Open Font License in `src/fonts/`.


> If `bun run dev` dies with `cron: Invalid job file` right after saving the
> cron file, just restart: Void's watcher read the file mid-save. Atomic save
> in your editor prevents it.

## Camino del Año (local preview)

Start a fresh creative world named `Camino365` in Horizon with a control socket. The generator uses the 365 daily counts and the verified PRs in `public/` to build and check the route.

```sh
node scripts/build-camino-world.mjs /path/to/horizon-ctl /path/to/camino.sock /path/to/saves/Camino365
git -C /path/to/horizon-web apply "$PWD/scripts/camino/horizon-web.patch"
(cd /path/to/horizon-web && PROFILE=fast web/build.sh)
node scripts/stage-camino-preview.mjs /path/to/horizon-web/web/dist /path/to/saves/Camino365
VITE_HORIZON_PREVIEW_URL=http://127.0.0.1:8187/ npm run dev
```

The patch targets Horizon Web at `cf7085fe1a5718ea7c00a04711cd08583f2e9407`. Build it with your prepared local resources. Run `python3 web/serve.py 8187` from that checkout to serve it on loopback. The staged page uses WebGPU and opens the map with a date selector. Add `?date=YYYY-MM-DD` to open at a specific stop. Keep the prepared game resources outside this repository and the portfolio's public deployment.

### Web demonstration

Capture six square screenshots in Horizon from one position with a 90° FOV at yaw angles 0, 90, 180 and −90, and pitches −90 and 90 at yaw 0. Save them as `south.png`, `west.png`, `north.png`, `east.png`, `up.png` and `down.png`. The panorama opens before the game starts and can be explored by dragging or with the arrow keys.

```sh
python3 scripts/camino/stitch-panorama.py /path/to/faces /path/to/panorama.jpg
npm run build:camino -- /path/to/horizon-web/web/dist /path/to/saves/Camino365 /path/to/panorama.jpg
npm run build
```

The build creates `public/camino/` with the panorama, the generated path and the Horizon runtime. The About page links to `/camino/` when those files are present. Use `npm run deploy` for the existing Cloudflare target. Refer to the [Minecraft Usage Guidelines](https://www.minecraft.net/en-us/usage-guidelines) before publishing a capture.

To walk the route, select a private resource package prepared from your own Horizon Web build. The browser reads it locally. Keep this archive outside `public/`.

```sh
npm run camino:resources -- /path/to/horizon-web/web/dist/fs /path/to/recursos-camino.tar.gz
```

## Verification

```sh
npm test        # Includes i18n, tabs, blog, cosmos model/worlds, sync mapping, data consistency
npm run typecheck
npm run build
```
