import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildLayout, publicStops } from '../scripts/camino/layout.mjs';
import { buildBridge, buildDay } from '../scripts/camino/terrain.mjs';

const read = (name) => JSON.parse(readFileSync(new URL(`../public/${name}.json`, import.meta.url), 'utf8'));
const { days } = read('github-data');
const { contributions } = read('contribution-evidence');
const layout = buildLayout(days, contributions);

describe('Camino del Año', () => {
  it('assigns every date exactly one reachable stop and joins its switchbacks', () => {
    expect(publicStops(layout).map((day) => day.date)).toEqual(days.map((day) => day.date));
    expect(new Set(layout.map(({ x, z }) => `${x}/${z}`)).size).toBe(365);

    for (let index = 1; index < layout.length; index += 1) {
      const before = layout[index - 1];
      const after = layout[index];
      expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
      if (before.row === after.row) {
        expect(Math.abs(after.from - before.to)).toBe(1);
        expect(buildDay(before, index - 1, after).stairs).toHaveLength(Number(after.y !== before.y));
      } else {
        expect(after.from).toBe(before.to);
        expect(buildBridge(before, after).some((line) => line.endsWith('stone_bricks'))).toBe(true);
      }
    }
  });

  it('preserves zero days and only places beacons for verified merges in the period', () => {
    expect(layout.filter((day) => day.count === 0).every((day) => day.streak === 0 && day.activity === 0)).toBe(true);
    expect(layout.flatMap((day) => day.prs.map((pr) => pr.url)).sort()).toEqual(contributions.map((pr) => pr.url).sort());
    const extra = { ...contributions[0], merged: false };
    expect(publicStops(buildLayout(days, [...contributions, extra]))).toEqual(publicStops(layout));
  });
});
