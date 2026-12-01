import assert from 'node:assert/strict';
import data from './public/github-data.json';
import {
  buildTerrain,
  cellPosition,
  CELL_SPACING,
  MAX_HEIGHT,
  MIN_HEIGHT,
  heightFor,
  moveSelection,
  monthMarks,
  periodDays,
  scaleTicks,
  terrainPeriods,
  terrainStats,
} from './src/three/terrainModel';
import type { ActivityDay } from './src/core/activityRange';
import type { GithubData } from './src/types';

const start = new Date('2025-01-01T12:00:00Z');
const synthetic: ActivityDay[] = Array.from({ length: 365 }, (_, i) => {
  const date = new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10);
  return { date, count: i % 9, level: Math.min(4, Math.floor((i % 9) / 2)) };
});
const terrain = buildTerrain(synthetic);
assert.equal(terrain.cells.length, 365);
assert.equal(terrain.cells[0].weekday, start.getUTCDay());
assert.equal(terrain.cells[0].week, 0);
const expectedWeeks = Math.floor((364 + start.getUTCDay()) / 7) + 1;
assert.equal(terrain.weeks, expectedWeeks);
assert.equal(new Set(terrain.cells.map((cell) => `${cell.week}:${cell.weekday}`)).size, 365);
assert.equal(terrain.cells.find((cell) => cell.count === 0)?.height, MIN_HEIGHT);
assert.equal(terrain.cells.find((cell) => cell.count === terrain.max)?.height, MAX_HEIGHT);
for (const cell of terrain.cells) {
  assert(Number.isFinite(cell.height));
  assert(cell.height >= MIN_HEIGHT && cell.height <= MAX_HEIGHT);
  assert.equal(cell.weekday, new Date(cell.date + 'T12:00:00Z').getUTCDay());
}
const byCount = [...terrain.cells].sort((a, b) => a.count - b.count);
for (let i = 1; i < byCount.length; i++) assert(byCount[i].height >= byCount[i - 1].height);
assert.deepEqual(buildTerrain([]), { cells: [], weeks: 0, max: 0, total: 0 });

const positions = terrain.cells.map((cell) => cellPosition(cell, terrain.weeks));
const meanX = positions.reduce((sum, [x]) => sum + x, 0) / positions.length;
assert(Math.abs(meanX) < 0.01, `mean x ${meanX}`);
for (const [, z] of positions) assert(Math.abs(z) <= 3 * CELL_SPACING + 1e-9);

assert.equal(moveSelection(terrain, 20, 'ArrowLeft'), 13);
assert.equal(moveSelection(terrain, 20, 'ArrowRight'), 27);
assert.equal(moveSelection(terrain, 20, 'ArrowUp'), 19);
assert.equal(moveSelection(terrain, 20, 'ArrowDown'), 21);
assert.equal(moveSelection(terrain, 3, 'ArrowLeft'), 0);
assert.equal(moveSelection(terrain, 360, 'ArrowRight'), 364);
assert.equal(moveSelection(terrain, 20, 'Home'), 0);
assert.equal(moveSelection(terrain, 20, 'End'), 364);
assert.equal(moveSelection(terrain, -1, 'ArrowUp'), 364);
assert.equal(moveSelection(terrain, 20, 'x'), 20);
assert.equal(moveSelection(buildTerrain([]), -1, 'ArrowDown'), -1);

const github = data as unknown as GithubData;
assert.equal(periodDays(github, 'recent').length, 365);
const periods = terrainPeriods(github);
assert.equal(periods[0], 'recent');
const years = periods.slice(1);
assert.deepEqual(years, [...years].sort().reverse());
for (const year of years) {
  const days = periodDays(github, year);
  assert(days.length > 0);
  assert(days.every((day) => day.date.startsWith(year)));
}
assert.deepEqual(periodDays(github, 'unknown'), []);

assert.equal(heightFor(0, 100, 'log'), MIN_HEIGHT);
assert.equal(heightFor(100, 100, 'log'), MAX_HEIGHT);
assert.equal(heightFor(50, 100, 'linear'), MIN_HEIGHT + (MAX_HEIGHT - MIN_HEIGHT) * 0.5);
assert(heightFor(10, 100, 'log') > heightFor(10, 100, 'linear'));
assert.equal(heightFor(10, 0, 'linear'), MIN_HEIGHT);
assert.equal(buildTerrain(synthetic, 'linear').cells.find((cell) => cell.count === terrain.max)?.height, MAX_HEIGHT);

const streakDays: ActivityDay[] = [
  { date: '2025-01-01', count: 2, level: 1 },
  { date: '2025-01-02', count: 1, level: 1 },
  { date: '2025-01-03', count: 0, level: 0 },
  { date: '2025-01-04', count: 4, level: 2 },
  { date: '2025-01-05', count: 1, level: 1 },
  { date: '2025-01-06', count: 3, level: 2 },
];
assert.deepEqual(terrainStats(streakDays), {
  total: 11,
  activeDays: 5,
  best: { date: '2025-01-04', count: 4 },
  currentStreak: 3,
  longestStreak: 3,
});
assert.equal(terrainStats([{ date: '2025-01-01', count: 0, level: 0 }]).currentStreak, 0);
assert.equal(terrainStats([]).best, null);

const recentTerrain = buildTerrain(periodDays(github, 'recent'));
const marks = monthMarks(recentTerrain);
assert(marks.length === 12 || marks.length === 13, `expected 12 or 13 month marks, got ${marks.length}`);
assert.equal(marks[0].week, 0);
for (let i = 1; i < marks.length; i++) {
  assert(marks[i].week >= marks[i - 1].week);
  assert(marks[i].month > marks[i - 1].month);
}
for (const scale of ['log', 'linear'] as const) {
  const ticks = scaleTicks(123, scale);
  assert(ticks.length >= 2);
  assert.equal(ticks[0].count, 0);
  assert(new Set(ticks.map((tick) => tick.count)).size === ticks.length);
  for (let i = 1; i < ticks.length; i++) {
    assert(ticks[i].count > ticks[i - 1].count);
    assert(ticks[i].height >= ticks[i - 1].height);
  }
  assert(ticks.every((tick) => tick.count <= 123 && tick.height <= MAX_HEIGHT));
}
assert.deepEqual(scaleTicks(0, 'linear'), [{ count: 0, height: MIN_HEIGHT }]);

console.log(`Verified terrain layout, heights, keyboard selection, and ${years.length} GitHub activity periods.`);
