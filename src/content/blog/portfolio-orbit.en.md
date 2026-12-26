This site itself is the project. Instead of showing a screenshot of my GitHub activity, I render it as a 3D orbital system: each contribution day is a node orbiting in tilted shells around a compact nucleus, and you can rotate it, zoom in, and read any day's count. Behind it there are three pieces worth explaining: the pure data model, the Three.js scene, and the migration from loose scripts to a real test suite.

## A pure model, testable without a browser

The scene knows nothing about GitHub. It receives an array of days (`{ date, count }`) and a model turns that into orbital positions: radius by intensity, phase by date, tilt by shell. That model is pure TypeScript with no DOM, so it is tested in Node in milliseconds:

```ts
import { describe, expect, it } from 'vitest';
import { orbitPosition } from '../src/three/constellationModel';

describe('constellation', () => {
  it('places stronger days on outer shells', () => {
    const weak = orbitPosition({ date: '2026-12-01', count: 1 }, 0);
    const strong = orbitPosition({ date: '2026-12-01', count: 40 }, 0);
    expect(strong.radius).toBeGreaterThan(weak.radius);
  });
});
```

Separating the model from the scene pays twice: logic tests run without WebGL, and the scene only worries about camera, lighting and animation.

## From loose scripts to Vitest

Before, there were six verification scripts (`verify-blog.mts`, `verify-terrain.mts`, …) that had to be run by hand and that nobody ran by accident. I migrated them to Vitest keeping the same assertions: translation parity across 10 locales, GitHub snapshot consistency (365 consecutive days, owned-repo star sum), article metadata and CV routes. One command now covers everything:

```bash
npm test        # 7 suites, ~930 lines of tests
npm run typecheck
npm run build
```

The i18n test earns its keep the most: it requires all 10 dictionaries to have exactly the same keys and no `{count}` placeholder lost in translation. When I add a new Spanish key, the test forces me to add it in German, Japanese and Arabic before merging.

## Fresh data without my own server

The GitHub snapshot is not scraped in the browser. A daily cron (06:00 UTC) runs in a Cloudflare Worker via Void, queries the REST API, and stores the result in KV with a 7-day TTL; the frontend reads it from `/api/github` and falls back to a bundled JSON if KV does not answer. The GitHub API cannot rebuild daily contribution history, so each sync carries the previous history forward and only replaces repos, stars and recent commits:

```ts
// routes/api/github.ts — KV first, bundle as fallback
const cached = await KV.get('github-snapshot', 'json');
return cached ?? bundledSnapshot;
```

The result is a fast static page that still shows yesterday's activity, with no keys on the client thanks to a token stored as a Worker secret. And since all of this lives in [the repository](https://github.com/nglmercer/memelser-portafolio), the portfolio itself works as evidence: Three.js/WebGL, Vue 3 with TypeScript, Vize and Biome tooling, Vitest tests and edge deployment on Cloudflare.
