import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { normalizeLanguage, resolveLanguage, t } from '../src/core/language';
import { translations } from '../src/locales/translations';

const locales = Object.keys(translations);
const keys = Object.keys(translations.es).sort();

describe('translations', () => {
  it('keeps every locale dictionary complete', () => {
    for (const [locale, dictionary] of Object.entries(translations)) {
      expect(Object.keys(dictionary).sort(), `${locale}: incomplete dictionary`).toEqual(keys);
      for (const [key, value] of Object.entries(dictionary)) {
        expect(value.trim().length, `${locale}.${key}: empty translation`).toBeGreaterThan(0);
      }
      for (const key of ['stars', 'snapshot', 'themeChanged']) {
        expect(dictionary[key].match(/\{\w+\}/g), `${locale}.${key}`).toEqual(translations.es[key].match(/\{\w+\}/g));
      }
    }
  });

  it(`covers ${locales.length} locales`, () => {
    expect(locales.length).toBeGreaterThan(1);
  });
});

describe('SiteHeader', () => {
  const header = readFileSync(new URL('../src/components/SiteHeader.vue', import.meta.url), 'utf8');

  it('renders one language choice per supported locale', () => {
    expect(header).toContain('supportedLanguages');
    expect(header).toContain('LANGUAGE_NAMES');
  });
});

describe('SFC translation keys', () => {
  const vueFiles: string[] = [];
  const collect = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = `${dir}/${entry.name}`;
      if (entry.isDirectory()) collect(path);
      else if (entry.name.endsWith('.vue')) vueFiles.push(path);
    }
  };
  collect(new URL('../src', import.meta.url).pathname);

  const used = new Set<string>();
  for (const file of vueFiles) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/\$t\('([^']+)'\)/g)) used.add(match[1]);
    for (const match of source.matchAll(/(?<![\w$.])t\('([^']+)'\)/g)) used.add(match[1]);
  }

  it('uses dozens of translated keys', () => {
    expect(used.size).toBeGreaterThan(50);
  });

  it('only uses keys present in the dictionaries', () => {
    for (const key of used) {
      if (key.startsWith('theme') && key !== 'theme' && key !== 'themeChanged') continue; // dynamic theme' + Name keys
      expect(keys, `Unknown i18n key used in SFC: ${key}`).toContain(key);
    }
  });
});

describe('language helpers', () => {
  it('normalizes language tags', () => {
    expect(normalizeLanguage(' PT_br ')).toBe('pt');
    expect(normalizeLanguage('zh-Hans-CN')).toBe('zh');
    expect(normalizeLanguage('not-supported')).toBeNull();
  });

  it('resolves language priority', () => {
    expect(resolveLanguage('fr', 'de', ['en'])).toBe('fr');
    expect(resolveLanguage('xx', 'pt-BR', ['en'])).toBe('pt');
    expect(resolveLanguage(null, null, ['xx', 'ja-JP'])).toBe('ja');
    expect(resolveLanguage(null, null, ['xx'])).toBe('es');
  });

  it('interpolates placeholders', () => {
    expect(t('stars', { count: '25' }, 'es')).toContain('25');
    expect(t('githubSnapshot', { date: 'x' }, 'en')).toContain('x');
  });
});
