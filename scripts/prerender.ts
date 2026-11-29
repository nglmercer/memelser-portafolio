/**
 * Post-build step: writes one static HTML shell per route (so crawlers and link previews see
 * the right title, description and Open Graph tags) plus sitemap.xml, rss.xml and robots.txt.
 * Set SITE_URL (for example https://example.com) to emit absolute URLs; without it the
 * shells are still written but the sitemap, RSS feed and canonical links are skipped.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { postList } from '../src/data/posts';
import { pathFor, postSlugs, type View } from '../src/core/routing';

const outDir = join(process.cwd(), 'dist', 'client');
const site = (process.env.SITE_URL ?? '').replace(/\/+$/, '');

interface Page {
  path: string;
  title: string;
  description: string;
  type: 'website' | 'article';
}

const staticPages: Array<[View, string, string]> = [
  ['projects', 'Proyectos', 'Proyectos de memelser: motores en Rust, bindings nativos, herramientas de streaming y contribuciones open source.'],
  ['blog', 'Blog', 'Notas técnicas sobre motores, herramientas y bindings nativos, con código real de mis proyectos.'],
  ['about', 'Sobre mí', 'Desarrollador web, desktop y multiplataforma en Perú. Rust, TypeScript y herramientas para creadores.'],
];

const pages: Page[] = [
  ...staticPages.map(([view, title, description]) => ({
    path: pathFor(view),
    title: `${title} | memelser`,
    description,
    type: 'website' as const,
  })),
  ...postList.map((post) => ({
    path: pathFor('blog', post.slug),
    title: `${post.title.es} | memelser`,
    description: post.excerpt.es,
    type: 'article' as const,
  })),
];

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function setMeta(html: string, attr: 'name' | 'property', key: string, value: string): string {
  const pattern = new RegExp(`(<meta ${attr}="${key}" content=")[^"]*(")`);
  if (pattern.test(html)) return html.replace(pattern, `$1${escapeHtml(value)}$2`);
  return html.replace('</head>', `  <meta ${attr}="${key}" content="${escapeHtml(value)}">\n</head>`);
}

function render(template: string, page: Page): string {
  let html = template.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(page.title)}</title>`);
  html = setMeta(html, 'name', 'description', page.description);
  html = setMeta(html, 'property', 'og:title', page.title);
  html = setMeta(html, 'property', 'og:description', page.description);
  html = setMeta(html, 'property', 'og:type', page.type);
  html = setMeta(html, 'name', 'twitter:title', page.title);
  html = setMeta(html, 'name', 'twitter:description', page.description);
  if (site) {
    html = setMeta(html, 'property', 'og:url', site + page.path);
    html = html.replace('</head>', `  <link rel="canonical" href="${site}${page.path}">\n</head>`);
  }
  return html;
}

const template = await readFile(join(outDir, 'index.html'), 'utf8');
for (const page of pages) {
  const file = join(outDir, page.path, 'index.html');
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, render(template, page));
}
console.log(`Prerendered ${pages.length} route shells.`);

if (!site) {
  console.warn('SITE_URL is not set: skipping sitemap.xml, rss.xml and robots.txt.');
} else {
  const urls = ['/', ...pages.map((page) => page.path)];
  const today = new Date().toISOString().slice(0, 10);
  await writeFile(
    join(outDir, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((path) => `  <url><loc>${site}${path}</loc><lastmod>${today}</lastmod></url>`)
      .join('\n')}\n</urlset>\n`,
  );
  const items = postList
    .map(
      (post) =>
        `    <item><title>${escapeHtml(post.title.es)}</title><link>${site}${pathFor('blog', post.slug)}</link>` +
        `<guid>${site}${pathFor('blog', post.slug)}</guid><description>${escapeHtml(post.excerpt.es)}</description></item>`,
    )
    .join('\n');
  await writeFile(
    join(outDir, 'rss.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0">\n  <channel>\n    <title>memelser</title>\n    <link>${site}/blog</link>\n    <description>Notas técnicas sobre motores, herramientas y bindings nativos.</description>\n${items}\n  </channel>\n</rss>\n`,
  );
  await writeFile(join(outDir, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${site}/sitemap.xml\n`);
  console.log(`Wrote sitemap.xml, rss.xml and robots.txt for ${site} (${postSlugs.length} articles).`);
}
