import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { postSlugs, routeFromUrl, views } from '../src/core/routing';
import { postList } from '../src/data/posts';

describe('routeFromUrl', () => {
  it('parses URLs into views and posts', () => {
    expect(routeFromUrl('https://example.test/')).toEqual({ view: 'home', post: null });
    expect(routeFromUrl('https://example.test/?view=portfolio')).toEqual({ view: 'home', post: null });
    expect(routeFromUrl('https://example.test/#proyectos')).toEqual({ view: 'projects', post: null });
    expect(routeFromUrl('https://example.test/#contacto')).toEqual({ view: 'about', post: null });
    expect(routeFromUrl('https://example.test/?view=blog&post=napi-vm&lang=ja')).toEqual({
      view: 'blog',
      post: 'napi-vm',
    });
    expect(routeFromUrl('https://example.test/?view=blog&post=invalid')).toEqual({ view: 'blog', post: null });
    expect(routeFromUrl('https://example.test/?view=home&post=napi-vm')).toEqual({ view: 'home', post: null });
    expect(routeFromUrl('https://example.test/#blog')).toEqual({ view: 'blog', post: null });
  });
});

// The Vue shell must preserve the four tab panels, the article routes,
// and the ?view= / ?post= URL contract from the legacy page.
describe('tab panels', () => {
  const viewSource = readFileSync(new URL('../src/views/PortfolioView.vue', import.meta.url), 'utf8');

  it('renders a panel and label link for every view', () => {
    for (const v of views) {
      expect(viewSource, `Missing tab panel: ${v}`).toContain(`id="panel-${v}"`);
      expect(viewSource, `Missing tab label link: ${v}`).toContain(`aria-labelledby="tab-${v}"`);
    }
  });

  it('routes blog previews to article views', () => {
    expect(viewSource).toContain("navigate('blog', slug)");
  });
});

describe('article metadata', () => {
  it('has exactly one metadata entry per slug', () => {
    expect(postList.length).toBe(postSlugs.length);
  });

  it.each(postSlugs)('has Spanish and English markdown for %s', (slug) => {
    expect(
      postList.some((post) => post.slug === slug),
      `Missing article metadata: ${slug}`,
    ).toBe(true);
    for (const language of ['es', 'en']) {
      expect(
        existsSync(new URL(`../src/content/blog/${slug}.${language}.md`, import.meta.url)),
        `Missing ${language} article: ${slug}`,
      ).toBe(true);
    }
  });
});

describe('SiteHeader tabs', () => {
  const header = readFileSync(new URL('../src/components/SiteHeader.vue', import.meta.url), 'utf8');

  it('keeps the tablist pattern', () => {
    expect(header).toContain('role="tablist"');
  });

  it('keeps arrow-key navigation', () => {
    expect(header).toContain('ArrowRight');
  });
});

describe('index.html', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

  it('mounts the Vue app', () => {
    expect(html).toContain('<div id="app">');
    expect(html).toContain('/src/main.ts');
  });

  it('paints an inline splash before the bundle loads', () => {
    expect(html).toContain('id="app-loader"');
    expect(html).toContain('prefers-reduced-motion');
    expect(html).toContain("classList.add('show')");
  });
});

describe('app shell', () => {
  const shell = readFileSync(new URL('../src/App.vue', import.meta.url), 'utf8');
  const entry = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');

  it('shows a loader on slow redirects and route changes', () => {
    expect(shell).toContain('route-loader');
    expect(shell).toContain('beforeEach');
    expect(shell).toContain('afterEach');
  });

  it('dismisses the splash after mount', () => {
    expect(entry).toContain("getElementById('app-loader')");
  });
});

// The printable CV lives outside the four tabs at /cv, reachable from About.
describe('CV view', () => {
  const routerSource = readFileSync(new URL('../src/router/index.ts', import.meta.url), 'utf8');
  const cvSource = readFileSync(new URL('../src/views/CvView.vue', import.meta.url), 'utf8');
  const about = readFileSync(new URL('../src/components/AboutSection.vue', import.meta.url), 'utf8');

  it('is routed at /cv', () => {
    expect(routerSource).toContain("path: '/cv'");
  });

  it('offers printing with translated section labels', () => {
    expect(cvSource).toContain('window.print()');
    expect(cvSource).toContain('cvProfile');
    expect(cvSource).toContain('cvSkills');
  });

  it('is linked from About', () => {
    expect(about).toContain('to="/cv"');
  });
});
