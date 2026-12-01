import type { ActivityDay } from '../core/activityRange';
import type { GithubData } from '../types';

export interface TerrainCell {
  date: string;
  count: number;
  level: number;
  week: number;
  weekday: number;
  height: number;
}

export interface Terrain {
  cells: TerrainCell[];
  weeks: number;
  max: number;
  total: number;
}

export const MIN_HEIGHT = 0.04;
export const MAX_HEIGHT = 2.4;
export const CELL_SPACING = 0.22;

export type HeightScale = 'sqrt' | 'log' | 'linear';

export function heightRatio(count: number, max: number, scale: HeightScale = 'sqrt'): number {
  if (count === 0 || max === 0) return 0;
  if (scale === 'linear') return count / max;
  if (scale === 'sqrt') return Math.sqrt(count / max);
  return Math.log1p(count) / Math.log1p(max);
}

export function heightFor(count: number, max: number, scale: HeightScale = 'sqrt'): number {
  if (count === 0 || max === 0) return MIN_HEIGHT;
  return MIN_HEIGHT + (MAX_HEIGHT - MIN_HEIGHT) * heightRatio(count, max, scale);
}

export function buildTerrain(days: ActivityDay[], scale: HeightScale = 'sqrt'): Terrain {
  if (!days.length) return { cells: [], weeks: 0, max: 0, total: 0 };
  const firstWeekday = new Date(days[0].date + 'T12:00:00Z').getUTCDay();
  const max = Math.max(...days.map((d) => d.count), 0);
  const cells = days.map((day, i) => {
    const weekday = new Date(day.date + 'T12:00:00Z').getUTCDay();
    const week = Math.floor((i + firstWeekday) / 7);
    return {
      date: day.date,
      count: day.count,
      level: day.level,
      week,
      weekday,
      height: heightFor(day.count, max, scale),
    };
  });
  return {
    cells,
    weeks: cells.at(-1)!.week + 1,
    max,
    total: days.reduce((sum, day) => sum + day.count, 0),
  };
}

export function cellPosition(cell: TerrainCell, weeks: number, spacing = CELL_SPACING): [number, number] {
  return [(cell.week - (weeks - 1) / 2) * spacing, (cell.weekday - 3) * spacing];
}

export interface TerrainStats {
  total: number;
  activeDays: number;
  best: { date: string; count: number } | null;
  currentStreak: number;
  longestStreak: number;
}

export function terrainStats(days: ActivityDay[]): TerrainStats {
  let longestStreak = 0;
  let streak = 0;
  let best: TerrainStats['best'] = null;
  for (const day of days) {
    streak = day.count > 0 ? streak + 1 : 0;
    longestStreak = Math.max(longestStreak, streak);
    if (!best || day.count > best.count) best = { date: day.date, count: day.count };
  }
  let currentStreak = 0;
  for (let i = days.length - 1; i >= 0 && days[i].count > 0; i--) currentStreak++;
  return {
    total: days.reduce((sum, day) => sum + day.count, 0),
    activeDays: days.filter((day) => day.count > 0).length,
    best,
    currentStreak,
    longestStreak,
  };
}

export interface MonthMark {
  week: number;
  month: string;
}

export function monthMarks(terrain: Terrain): MonthMark[] {
  const marks: MonthMark[] = [];
  let previous = '';
  for (const cell of terrain.cells) {
    const month = cell.date.slice(0, 7);
    if (month !== previous) {
      marks.push({ week: cell.week, month });
      previous = month;
    }
  }
  return marks;
}

export interface ScaleTick {
  count: number;
  height: number;
}

export function scaleTicks(max: number, scale: HeightScale): ScaleTick[] {
  if (max <= 0) return [{ count: 0, height: MIN_HEIGHT }];
  const counts: number[] = [0];
  if (scale === 'log') {
    for (let value = 1; value < max; value *= 10) counts.push(value);
    counts.push(max);
  } else {
    const rawStep = max / 4;
    const exponent = Math.floor(Math.log10(rawStep));
    const power = 10 ** exponent;
    let step = power;
    for (const multiplier of [5, 2, 1]) {
      if (multiplier * power <= rawStep) {
        step = multiplier * power;
        break;
      }
    }
    if (rawStep < 1) step = 1;
    for (let i = 1; i <= 4; i++) {
      const value = step * i;
      if (value <= max) counts.push(value);
    }
    if (counts.at(-1) !== max) counts.push(max);
  }
  const unique = [...new Set(counts)].sort((a, b) => a - b);
  return unique.map((count) => ({ count, height: heightFor(count, max, scale) }));
}

export function terrainPeriods(data: Pick<GithubData, 'history'>): string[] {
  const years = [...new Set(data.history.map((day) => day.date.slice(0, 4)))].sort().reverse();
  return ['recent', ...years];
}

export function periodDays(data: Pick<GithubData, 'days' | 'history'>, period: string): ActivityDay[] {
  if (period === 'recent') return data.days;
  if (/^\d{4}$/.test(period)) return data.history.filter((day) => day.date.startsWith(period));
  return [];
}

export function moveSelection(terrain: Terrain, index: number, key: string): number {
  const last = terrain.cells.length - 1;
  if (last < 0) return -1;
  if (index === -1 && key.startsWith('Arrow')) return last;
  let next = index;
  if (key === 'ArrowLeft') next = index - 7;
  else if (key === 'ArrowRight') next = index + 7;
  else if (key === 'ArrowUp') next = index - 1;
  else if (key === 'ArrowDown') next = index + 1;
  else if (key === 'Home') next = 0;
  else if (key === 'End') next = last;
  else return index;
  return Math.max(0, Math.min(last, next));
}
