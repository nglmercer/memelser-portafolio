import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fullName, repoUrl, showcaseProjects, siteLabel } from '../src/data/portfolio';
import { translations } from '../src/locales/translations';
import snapshot from '../public/github-data.json';
import { updateCalendar } from '../scripts/lib/github';

describe('project gallery', () => {
  it.each(showcaseProjects)('has a visual, valid source and copy for $repo', (project) => {
    expect(project.image || project.video || project.illustration || project.example?.length).toBeTruthy();
    for (const file of [project.image, project.video].filter(Boolean)) {
      expect(existsSync(new URL('../public/work/' + file, import.meta.url))).toBe(true);
    }
    const repo = snapshot.repos.find((entry) => entry.fullName === fullName(project));
    expect(repo?.url).toBe(repoUrl(project.repo));
    for (const messages of Object.values(translations)) expect(messages[project.description]).toBeTruthy();
  });

  it('separates packages from pages and ships both samples', () => {
    expect(siteLabel('https://www.npmjs.com/package/napi-vm')).toBe('npm');
    expect(siteLabel('https://remakelive.github.io/nnnoiseless/')).toBe('GitHub Pages');
    for (const lang of ['es', 'en']) {
      expect(existsSync(new URL('../public/work/' + lang + '.flac', import.meta.url))).toBe(true);
    }
  });
});

describe('calendar refresh', () => {
  it('requires complete labels and preserves previous years', () => {
    expect(() => updateCalendar(snapshot, '')).toThrow('Incomplete public calendar');
    const html = snapshot.days.map(({ date, level, count }, i) =>
      `<td data-date="${date}" id="day-${i}" data-level="${level}"></td>` +
      `<tool-tip for="day-${i}">${count || 'No'} contribution${count === 1 ? '' : 's'} on date</tool-tip>`
    ).join('');
    const result = updateCalendar(snapshot, html);
    expect(result.history).toEqual(snapshot.history);
    expect(result.stats).toEqual(snapshot.stats);
  });
});
