import type { PostSlug } from '../core/routing';

// Vite-only: resolved at build time, so the tests never import this module.
const sources = import.meta.glob('../content/blog/*.md', { query: '?raw', import: 'default' }) as Record<
  string,
  () => Promise<string>
>;

/** Loads the Markdown source on demand (one chunk per article and language). */
export function loadPostSource(slug: PostSlug, locale: string): Promise<string> {
  const language = locale === 'es' ? 'es' : 'en';
  const load = sources[`../content/blog/${slug}.${language}.md`];
  return load ? load() : Promise.reject(new Error(`Missing article: ${slug}.${language}`));
}
