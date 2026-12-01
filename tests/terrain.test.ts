import { describe, expect, it } from 'vitest';
import data from '../public/github-data.json';
import type { ActivityDay } from '../src/core/activityRange';
import {
  buildTerrain,
  CELL_SPACING,
  cellPosition,
  heightFor,
  MAX_HEIGHT,
  MIN_HEIGHT,
  monthMarks,
  moveSelection,
  periodDays,
  scaleTicks,
  terrainPeriods,
  terrainStats,
} from '../src/three/terrainModel';
import type { GithubData } from '../src/types';

const start = new Date('2025-01-01T12:00:00Z');
const synthetic: ActivityDay[] = Array.from({ length: 365 }, (_, i) => {
  const date = new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10);
  return { date, count: i % 9, level: Math.min(4, Math.floor((i % 9) / 2)) };
});
const terrain = buildTerrain(synthetic);

describe('buildTerrain', () => {
  it('lays out one cell per day in week columns', () => {
    expect(terrain.cells.length).toBe(365);
    expect(terrain.cells[0].weekday).toBe(start.getUTCDay());
    expect(terrain.cells[0].week).toBe(0);
    const expectedWeeks = Math.floor((364 + start.getUTCDay()) / 7) + 1;
    expect(terrain.weeks).toBe(expectedWeeks);
    expect(new Set(terrain.cells.map((cell) => `${cell.week}:${cell.weekday}`)).size).toBe(365);
  });

  it('maps counts to heights within bounds', () => {
    expect(terrain.cells.find((cell) => cell.count === 0)?.height).toBe(MIN_HEIGHT);
    expect(terrain.cells.find((cell) => cell.count === terrain.max)?.height).toBe(MAX_HEIGHT);
    for (const cell of terrain.cells) {
      expect(Number.isFinite(cell.height)).toBe(true);
      expect(cell.height).toBeGreaterThanOrEqual(MIN_HEIGHT);
      expect(cell.height).toBeLessThanOrEqual(MAX_HEIGHT);
      expect(cell.weekday).toBe(new Date(cell.date + 'T12:00:00Z').getUTCDay());
    }
    const byCount = [...terrain.cells].sort((a, b) => a.count - b.count);
    for (let i = 1; i < byCount.length; i++) expect(byCount[i].height).toBeGreaterThanOrEqual(byCount[i - 1].height);
  });

  it('handles empty input', () => {
    expect(buildTerrain([])).toEqual({ cells: [], weeks: 0, max: 0, total: 0 });
  });

  it('centers the grid around the origin', () => {
    const positions = terrain.cells.map((cell) => cellPosition(cell, terrain.weeks));
    const meanX = positions.reduce((sum, [x]) => sum + x, 0) / positions.length;
    expect(Math.abs(meanX)).toBeLessThan(0.01);
    for (const [, z] of positions) expect(Math.abs(z)).toBeLessThanOrEqual(3 * CELL_SPACING + 1e-9);
  });
});

describe('moveSelection', () => {
  it('moves by week and day with arrow keys', () => {
    expect(moveSelection(terrain, 20, 'ArrowLeft')).toBe(13);
    expect(moveSelection(terrain, 20, 'ArrowRight')).toBe(27);
    expect(moveSelection(terrain, 20, 'ArrowUp')).toBe(19);
    expect(moveSelection(terrain, 20, 'ArrowDown')).toBe(21);
  });

  it('clamps at the edges', () => {
    expect(moveSelection(terrain, 3, 'ArrowLeft')).toBe(0);
    expect(moveSelection(terrain, 360, 'ArrowRight')).toBe(364);
    expect(moveSelection(terrain, -1, 'ArrowUp')).toBe(364);
  });

  it('supports Home/End and ignores unknown keys', () => {
    expect(moveSelection(terrain, 20, 'Home')).toBe(0);
    expect(moveSelection(terrain, 20, 'End')).toBe(364);
    expect(moveSelection(terrain, 20, 'x')).toBe(20);
    expect(moveSelection(buildTerrain([]), -1, 'ArrowDown')).toBe(-1);
  });
});

describe('activity periods', () => {
  const github = data as unknown as GithubData;

  it('keeps the recent period at 365 days', () => {
    expect(periodDays(github, 'recent').length).toBe(365);
  });

  it('lists recent first, then years newest-first', () => {
    const periods = terrainPeriods(github);
    expect(periods[0]).toBe('recent');
    const years = periods.slice(1);
    expect(years).toEqual([...years].sort().reverse());
    for (const year of years) {
      const days = periodDays(github, year);
      expect(days.length).toBeGreaterThan(0);
      expect(days.every((day) => day.date.startsWith(year))).toBe(true);
    }
  });

  it('returns no days for an unknown period', () => {
    expect(periodDays(github, 'unknown')).toEqual([]);
  });
});

describe('heightFor', () => {
  it('maps counts to the height range', () => {
    expect(heightFor(0, 100, 'log')).toBe(MIN_HEIGHT);
    expect(heightFor(100, 100, 'log')).toBe(MAX_HEIGHT);
    expect(heightFor(50, 100, 'linear')).toBe(MIN_HEIGHT + (MAX_HEIGHT - MIN_HEIGHT) * 0.5);
    expect(heightFor(25, 100, 'sqrt')).toBeCloseTo(MIN_HEIGHT + (MAX_HEIGHT - MIN_HEIGHT) * 0.5);
    expect(heightFor(10, 100, 'sqrt')).toBeGreaterThan(heightFor(10, 100, 'linear'));
    expect(heightFor(10, 100, 'log')).toBeGreaterThan(heightFor(10, 100, 'linear'));
    expect(heightFor(10, 0, 'linear')).toBe(MIN_HEIGHT);
  });

  it('keeps the max cell at MAX_HEIGHT under the linear scale', () => {
    expect(buildTerrain(synthetic, 'linear').cells.find((cell) => cell.count === terrain.max)?.height).toBe(MAX_HEIGHT);
  });
});

describe('terrainStats', () => {
  const streakDays: ActivityDay[] = [
    { date: '2025-01-01', count: 2, level: 1 },
    { date: '2025-01-02', count: 1, level: 1 },
    { date: '2025-01-03', count: 0, level: 0 },
    { date: '2025-01-04', count: 4, level: 2 },
    { date: '2025-01-05', count: 1, level: 1 },
    { date: '2025-01-06', count: 3, level: 2 },
  ];

  it('totals contributions, active days, best day, and streaks', () => {
    expect(terrainStats(streakDays)).toEqual({
      total: 11,
      activeDays: 5,
      best: { date: '2025-01-04', count: 4 },
      currentStreak: 3,
      longestStreak: 3,
    });
  });

  it('handles edge cases', () => {
    expect(terrainStats([{ date: '2025-01-01', count: 0, level: 0 }]).currentStreak).toBe(0);
    expect(terrainStats([]).best).toBeNull();
  });
});

describe('monthMarks', () => {
  const github = data as unknown as GithubData;
  const recentTerrain = buildTerrain(periodDays(github, 'recent'));
  const marks = monthMarks(recentTerrain);

  it('marks each month in order', () => {
    expect(marks.length === 12 || marks.length === 13).toBe(true);
    expect(marks[0].week).toBe(0);
    for (let i = 1; i < marks.length; i++) {
      expect(marks[i].week).toBeGreaterThanOrEqual(marks[i - 1].week);
      expect(marks[i].month > marks[i - 1].month).toBe(true);
    }
  });
});

describe('scaleTicks', () => {
  it.each(['sqrt', 'log', 'linear'] as const)('produces ordered ticks for %s scale', (scale) => {
    const ticks = scaleTicks(123, scale);
    expect(ticks.length).toBeGreaterThanOrEqual(2);
    expect(ticks[0].count).toBe(0);
    expect(new Set(ticks.map((tick) => tick.count)).size).toBe(ticks.length);
    for (let i = 1; i < ticks.length; i++) {
      expect(ticks[i].count).toBeGreaterThan(ticks[i - 1].count);
      expect(ticks[i].height).toBeGreaterThanOrEqual(ticks[i - 1].height);
    }
    expect(ticks.every((tick) => tick.count <= 123 && tick.height <= MAX_HEIGHT)).toBe(true);
  });

  it('returns a single minimum tick for zero max', () => {
    expect(scaleTicks(0, 'linear')).toEqual([{ count: 0, height: MIN_HEIGHT }]);
  });
});
