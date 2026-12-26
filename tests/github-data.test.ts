import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const d = JSON.parse(readFileSync(new URL('../public/github-data.json', import.meta.url), 'utf8'));

describe('github-data.json', () => {
  it('keeps repo count and unique ids consistent', () => {
    expect(d.repos.length).toBe(d.stats.publicRepos);
    expect(new Set(d.repos.map((r: { id: number }) => r.id)).size).toBe(d.repos.length);
  });

  it('counts stars from owned repos only', () => {
    expect(d.stats.stars, 'stars must equal the sum over non-fork repos').toBe(
      d.repos.filter((r: { isFork: boolean }) => !r.isFork).reduce((s: number, r: { stars: number }) => s + r.stars, 0),
    );
  });

  it('has 365 consecutive contribution days', () => {
    expect(d.days.length).toBe(365);
    for (let i = 0; i < d.days.length; i++) {
      expect(Number.isInteger(d.days[i].count) && d.days[i].count >= 0).toBe(true);
      expect(d.days[i].level).toBeGreaterThanOrEqual(0);
      expect(d.days[i].level).toBeLessThanOrEqual(4);
      if (i)
        expect(new Date(d.days[i].date).getTime() - new Date(d.days[i - 1].date).getTime()).toBe(86400000);
    }
  });

  it('matches aggregate contribution stats', () => {
    expect(d.stats.contributions, 'contributions must equal the sum of daily counts').toBe(
      d.days.reduce((s: number, x: { count: number }) => s + x.count, 0),
    );
  });

  it('links repos and demos to https', () => {
    for (const r of d.repos as { url: string; fullName: string; demo: string | null }[]) {
      expect(r.url).toBe(`https://github.com/${r.fullName}`);
      expect(r.fullName).toMatch(/^[\w.-]+\/[\w.-]+$/);
      if (r.demo) expect(r.demo.startsWith('https://')).toBe(true);
    }
  });

  it('links commits to GitHub with full sha', () => {
    for (const c of d.commits as { sha: string; url: string }[]) {
      expect(c.sha).toMatch(/^[a-f0-9]{40}$/);
      expect(c.url.startsWith('https://github.com/')).toBe(true);
    }
  });
});
