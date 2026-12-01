import { describe, expect, it } from 'vitest';
import data from '../public/github-data.json';
import type { ActivityDay } from '../src/core/activityRange';
import {
  buildConstellationLayout,
  CONSTELLATION_MAX_HEIGHT,
  CONSTELLATION_MIN_HEIGHT,
  CONSTELLATION_NODE_MAX_RADIUS,
  CONSTELLATION_NODE_MIN_RADIUS,
  constellationHeightFor,
  constellationOrbitPoint,
  constellationScaleTicks,
} from '../src/three/constellationModel';
import { periodDays } from '../src/three/terrainModel';
import type { GithubData } from '../src/types';

const start = new Date(Date.UTC(2025, 0, 1, 12));
const synthetic: ActivityDay[] = Array.from({ length: 365 }, (_, i) => {
  const date = new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10);
  return { date, count: i % 11, level: Math.min(4, Math.floor((i % 11) / 2)) };
});

describe('buildConstellationLayout', () => {
  const constellation = buildConstellationLayout(synthetic);

  it('keeps one selectable orbital node per day', () => {
    expect(constellation.cells.length).toBe(365);
    expect(constellation.total).toBe(synthetic.reduce((sum, day) => sum + day.count, 0));
    expect(new Set(constellation.cells.map((cell) => cell.date)).size).toBe(365);
    expect(new Set(constellation.cells.map((cell) => `${cell.x}:${cell.y}:${cell.z}`)).size).toBe(365);
  });

  it('arranges months as bounded orbital rings around a core', () => {
    const months = new Set(constellation.cells.map((cell) => cell.date.slice(0, 7)));
    expect(constellation.rows).toBe(months.size);
    for (const cell of constellation.cells) {
      const radial = Math.sqrt(cell.x * cell.x + cell.z * cell.z);
      expect(radial).toBeGreaterThan(0.45);
      expect(radial).toBeLessThan(2.1);
      expect(Math.abs(cell.rowCenter)).toBeLessThan(1.3);
      expect(Math.abs(cell.x)).toBeLessThanOrEqual(constellation.width / 2);
      expect(Math.abs(cell.z)).toBeLessThanOrEqual(constellation.depth / 2);
    }
  });

  it('alternates orbit direction between adjacent month rings', () => {
    const directions = [...new Map(constellation.cells.map((cell) => [cell.row, cell.direction])).values()];
    for (let i = 1; i < directions.length; i++) expect(directions[i]).not.toBe(directions[i - 1]);
  });


  it('uses tilted orbital planes around each month center', () => {
    expect(constellationOrbitPoint(1, 0, 0.5, 0, 0)).toEqual([1, 0.5, 0]);
    const tilted = constellationOrbitPoint(1, Math.PI / 2, 0.5, Math.PI / 2, 0);
    expect(tilted[0]).toBeCloseTo(0);
    expect(tilted[1]).toBeCloseTo(-0.5);
    expect(tilted[2]).toBeCloseTo(0);
    const tilts = new Set(constellation.cells.map((cell) => `${cell.tiltX}:${cell.tiltZ}`));
    expect(tilts.size).toBeGreaterThan(3);
  });

  it('uses deterministic positions', () => {
    expect(buildConstellationLayout(synthetic)).toEqual(constellation);
  });

  it('handles empty input', () => {
    expect(buildConstellationLayout([])).toEqual({
      cells: [],
      weeks: 0,
      max: 0,
      total: 0,
      rows: 0,
      columns: 0,
      width: 0,
      depth: 0,
    });
  });
});

describe('constellation scale', () => {
  it('maps counts to bounded heights and radii', () => {
    const constellation = buildConstellationLayout(synthetic);
    expect(constellationHeightFor(0, 100, 'sqrt')).toBe(CONSTELLATION_MIN_HEIGHT);
    expect(constellationHeightFor(100, 100, 'sqrt')).toBeCloseTo(CONSTELLATION_MAX_HEIGHT);
    for (const cell of constellation.cells) {
      expect(cell.height).toBeGreaterThanOrEqual(CONSTELLATION_MIN_HEIGHT);
      expect(cell.height).toBeLessThanOrEqual(CONSTELLATION_MAX_HEIGHT + 1e-9);
      expect(cell.radius).toBeGreaterThanOrEqual(CONSTELLATION_NODE_MIN_RADIUS);
      expect(cell.radius).toBeLessThanOrEqual(CONSTELLATION_NODE_MAX_RADIUS + 1e-9);
    }
  });

  it('keeps ordinary activity visible without hiding the maximum peak', () => {
    const low = constellationHeightFor(10, 100, 'linear');
    const perceptual = constellationHeightFor(10, 100, 'sqrt');
    const peak = constellationHeightFor(100, 100, 'sqrt');
    expect(perceptual).toBeGreaterThan(low);
    expect(peak - perceptual).toBeGreaterThan((CONSTELLATION_MAX_HEIGHT - CONSTELLATION_MIN_HEIGHT) * 0.45);
  });

  it('produces ordered scale ticks', () => {
    const ticks = constellationScaleTicks(123, 'sqrt');
    expect(ticks.length).toBeGreaterThanOrEqual(2);
    expect(ticks[0].count).toBe(0);
    for (let i = 1; i < ticks.length; i++) {
      expect(ticks[i].count).toBeGreaterThan(ticks[i - 1].count);
      expect(ticks[i].height).toBeGreaterThan(ticks[i - 1].height);
    }
  });
});

describe('real GitHub constellation data', () => {
  const github = data as unknown as GithubData;
  const constellation = buildConstellationLayout(periodDays(github, 'recent'));

  it('fits a rolling year without dropping days', () => {
    const months = new Set(constellation.cells.map((cell) => cell.date.slice(0, 7)));
    expect(constellation.cells.length).toBe(365);
    expect(constellation.rows).toBe(months.size);
    expect(constellation.max).toBe(123);
    expect(constellation.total).toBe(7315);
  });
});
