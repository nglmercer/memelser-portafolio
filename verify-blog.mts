import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderMarkdown } from './src/core/markdown';
import { hasPost, postSlugs } from './src/core/routing';
import { articleLanguages, localized, postList } from './src/data/posts';

const labels = { copy: 'Copy' };

// The renderer adds ids to h2 headings, copy buttons to code, and escapes code content.
const sample = renderMarkdown(
  '## Primero\n\ntexto con `codigo`\n\n## Primero\n\n```js\nconst a = "<b>";\n```\n\n| A | B |\n| - | - |\n| 1 | 2 |\n',
  labels,
);
assert.deepEqual(
  sample.headings.map((heading) => heading.id),
  ['primero', 'primero-2'],
  'Duplicate headings need unique ids',
);
assert(sample.html.includes('data-copy'), 'Code blocks need a copy button');
assert(sample.html.includes('&lt;b&gt;'), 'Code content must be escaped');
assert(sample.html.includes('class="table-scroll"'), 'Tables must scroll on small screens');

// Every article exists in both languages, renders, and links only to real places.
for (const post of postList) {
  assert(post.title.es && post.title.en && post.excerpt.es && post.excerpt.en, `${post.slug}: missing copy`);
  for (const language of articleLanguages) {
    assert(localized(post.title, language) && localized(post.excerpt, language), `${post.slug}: missing ${language} copy`);
  }
  assert.notEqual(localized(post.title, 'es'), localized(post.title, 'en'), `${post.slug}: titles must be translated`);
  for (const language of articleLanguages) {
    const source = readFileSync(new URL(`./src/content/blog/${post.slug}.${language}.md`, import.meta.url), 'utf8');
    const { html, headings } = renderMarkdown(source, labels);
    assert(headings.length >= 3, `${post.slug}.${language}: expected a few sections`);
    assert(html.includes('<pre>'), `${post.slug}.${language}: articles should show real code or commands`);
    assert(!/<script/i.test(html), `${post.slug}.${language}: no scripts in articles`);
    assert(!source.includes('TODO'), `${post.slug}.${language}: unfinished text`);
    for (const match of source.matchAll(/\]\(\/blog\/([\w-]+)\)/g)) {
      assert(hasPost(match[1]), `${post.slug}.${language}: broken internal link to ${match[1]}`);
    }
  }
}
assert.deepEqual(postList.map((post) => post.slug).sort(), [...postSlugs].sort());

console.log(`Verified ${postList.length} articles in ${articleLanguages.length} languages, the Markdown renderer, and internal links.`);
