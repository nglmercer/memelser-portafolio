import { Marked, type Tokens } from 'marked';

export interface Heading {
  id: string;
  text: string;
}

export interface RenderedMarkdown {
  html: string;
  headings: Heading[];
}

export interface MarkdownLabels {
  copy: string;
}

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'section';
}

/**
 * Renders trusted, repository-owned Markdown. Level-2 headings get stable ids for the
 * table of contents, and fenced code blocks get a language label and a copy button.
 */
export function renderMarkdown(source: string, labels: MarkdownLabels): RenderedMarkdown {
  const headings: Heading[] = [];
  const used = new Set<string>();
  const marked = new Marked({ gfm: true });
  marked.use({
    renderer: {
      heading(this, token: Tokens.Heading): string {
        const inner = this.parser.parseInline(token.tokens);
        if (token.depth !== 2) return `<h${token.depth}>${inner}</h${token.depth}>\n`;
        let id = slugify(token.text);
        for (let n = 2; used.has(id); n++) id = `${slugify(token.text)}-${n}`;
        used.add(id);
        headings.push({ id, text: token.text });
        return `<h2 id="${id}">${inner}</h2>\n`;
      },
      code(this, token: Tokens.Code): string {
        const language = (token.lang ?? '').trim().split(/\s+/)[0];
        const label = language ? `<span class="code-lang">${escapeHtml(language)}</span>` : '<span></span>';
        const button = `<button type="button" class="code-copy" data-copy aria-label="${escapeHtml(labels.copy)}">${escapeHtml(labels.copy)}</button>`;
        const cls = language ? ` class="language-${escapeHtml(language)}"` : '';
        return `<div class="code-block"><div class="code-head">${label}${button}</div><pre><code${cls}>${escapeHtml(token.text)}</code></pre></div>\n`;
      },
      table(this, token: Tokens.Table): string {
        const head = token.header
          .map((cell) => `<th>${this.parser.parseInline(cell.tokens)}</th>`)
          .join('');
        const rows = token.rows
          .map((row) => `<tr>${row.map((cell) => `<td>${this.parser.parseInline(cell.tokens)}</td>`).join('')}</tr>`)
          .join('');
        return `<div class="table-scroll"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>\n`;
      },
      link(this, token: Tokens.Link): string {
        const inner = this.parser.parseInline(token.tokens);
        const internal = token.href.startsWith('/') && !token.href.startsWith('//');
        const external = /^https?:\/\//.test(token.href);
        const attrs = external ? ' target="_blank" rel="noopener noreferrer"' : '';
        return `<a href="${escapeHtml(token.href)}"${attrs}${internal ? ' data-internal' : ''}>${inner}</a>`;
      },
    },
  });
  const html = marked.parse(source, { async: false }) as string;
  return { html, headings };
}
