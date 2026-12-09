import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderMarkdown } from '../src/core/markdown';
import { hasPost, postSlugs } from '../src/core/routing';
import { localized, postList } from '../src/data/posts';
import { supportedLanguages } from '../src/core/language';

const labels = { copy: 'Copy' };

// The renderer adds ids to h2 headings, copy buttons to code, and escapes code content.
describe('renderMarkdown', () => {
  const sample = renderMarkdown(
    '## Primero\n\ntexto con `codigo`\n\n## Primero\n\n```js\nconst a = "<b>";\n```\n\n| A | B |\n| - | - |\n| 1 | 2 |\n',
    labels,
  );

  it('gives duplicate headings unique ids', () => {
    expect(sample.headings.map((heading) => heading.id)).toEqual(['primero', 'primero-2']);
  });

  it('adds copy buttons to code blocks', () => {
    expect(sample.html).toContain('data-copy');
  });

  it('escapes code content', () => {
    expect(sample.html).toContain('&lt;b&gt;');
  });

  it('wraps tables for small screens', () => {
    expect(sample.html).toContain('class="table-scroll"');
  });
});

describe('articles', () => {
  it.each(postList.map((post) => post.slug))('%s', (slug) => {
    const post = postList.find((p) => p.slug === slug)!;
    for (const locale of supportedLanguages) {
      expect(post.title[locale]?.trim(), `${slug}: missing ${locale} title`).toBeTruthy();
      expect(post.excerpt[locale]?.trim(), `${slug}: missing ${locale} excerpt`).toBeTruthy();
      const others = supportedLanguages.filter((other) => other !== locale);
      for (const other of others) {
        if (locale < other)
          expect(localized(post.title, locale), `${slug}: ${locale} title must differ from ${other}`).not.toBe(
            localized(post.title, other),
          );
      }
    }
    for (const language of supportedLanguages) {
      const source = readFileSync(new URL(`../src/content/blog/${slug}.${language}.md`, import.meta.url), 'utf8');
      const { html, headings } = renderMarkdown(source, labels);
      expect(headings.length, `${slug}.${language}: expected a few sections`).toBeGreaterThanOrEqual(3);
      expect(html, `${slug}.${language}: articles should show real code or commands`).toContain('<pre>');
      expect(html, `${slug}.${language}: no scripts in articles`).not.toMatch(/<script/i);
      expect(source, `${slug}.${language}: unfinished text`).not.toContain('TODO');
      for (const match of source.matchAll(/\]\(\?view=blog&post=([\w-]+)\)/g)) {
        expect(hasPost(match[1]), `${slug}.${language}: broken internal link to ${match[1]}`).toBe(true);
      }
    }
  });

  it('lists every published slug', () => {
    expect(postList.map((post) => post.slug).sort()).toEqual([...postSlugs].sort());
  });
});
