import type { PostSlug } from '../core/routing';

// Vite-only: resolved at build time, so the tests never import this module.
const sources = import.meta.glob('../content/blog/*.md', { query: '?raw', import: 'default' }) as Record<
  string,
  () => Promise<string>
>;

/**
 * Loads the Markdown source on demand (one chunk per article and language).
 * Every article is published in all supported locales; English is the
 * fallback for any locale without a translation chunk.
 */
export function loadPostSource(slug: PostSlug, locale: string): Promise<string> {
  const load = sources[`../content/blog/${slug}.${locale}.md`];
  if (load) return load();
  const fallback = sources[`../content/blog/${slug}.en.md`];
  return fallback ? fallback() : Promise.reject(new Error(`Missing article: ${slug}.${locale}`));
}
