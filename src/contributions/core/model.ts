import type { ActivityDay } from '../../core/activityRange';

/**
 * The activity model: a day-indexed view over the GitHub contribution history
 * with precomputed prefix statistics. Both procedural worlds read from this —
 * neither should re-derive totals or streaks on its own.
 */

export type HeightScale = 'linear' | 'sqrt' | 'log';

export interface MonthSpan {
  /** `YYYY-MM` key. */
  key: string;
  year: number;
  month: number;
  /** Inclusive first day index. */
  start: number;
  /** Inclusive last day index. */
  end: number;
  count: number;
}

export interface YearSpan {
  key: string;
  start: number;
  end: number;
  count: number;
}

export interface ActivityModel {
  days: readonly ActivityDay[];
  length: number;
  max: number;
  total: number;
  activeDays: number;
  /** count / max per day, 0 when the whole period is empty. */
  intensity: Float32Array;
  /** Visual height per day under the active scale, in [HEIGHT_MIN, HEIGHT_MAX]. */
  height: Float32Array;
  /** Cumulative contributions through day i (inclusive). */
  prefixTotal: Float64Array;
  /** Cumulative active days through day i (inclusive). */
  prefixActive: Int32Array;
  /** Length of the active streak ending at day i. */
  streakAt: Int32Array;
  /** Best single-day count seen up to day i. */
  bestCountAt: Int32Array;
  /** Index of that best day, -1 before the first day. */
  bestIndexAt: Int32Array;
  months: MonthSpan[];
  years: YearSpan[];
}

export const HEIGHT_MIN = 0.05;
export const HEIGHT_MAX = 1;

/** Relative height of a count against the period maximum, 0 for empty input. */
export function heightRatio(count: number, max: number, scale: HeightScale = 'sqrt'): number {
  if (count === 0 || max === 0) return 0;
  if (scale === 'linear') return count / max;
  if (scale === 'sqrt') return Math.sqrt(count / max);
  return Math.log1p(count) / Math.log1p(max);
}

/** Absolute height of a count in [HEIGHT_MIN, HEIGHT_MAX]; 0 maps to HEIGHT_MIN. */
export function heightFor(count: number, max: number, scale: HeightScale = 'sqrt'): number {
  if (count === 0 || max === 0) return HEIGHT_MIN;
  const value = HEIGHT_MIN + (HEIGHT_MAX - HEIGHT_MIN) * heightRatio(count, max, scale);
  return Math.min(HEIGHT_MAX, Math.max(HEIGHT_MIN, value));
}

/**
 * Builds the model. `days` must be a contiguous ascending range of ISO dates —
 * the sync script guarantees this for both `days` and `history`.
 */
export function buildActivityModel(days: readonly ActivityDay[], scale: HeightScale = 'sqrt'): ActivityModel {
  const length = days.length;
  const max = days.reduce((m, day) => Math.max(m, day.count), 0);
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const intensity = new Float32Array(length);
  const height = new Float32Array(length);
  const prefixTotal = new Float64Array(length);
  const prefixActive = new Int32Array(length);
  const streakAt = new Int32Array(length);
  const bestCountAt = new Int32Array(length);
  const bestIndexAt = new Int32Array(length);

  let streak = 0;
  let bestCount = -1;
  let bestIndex = -1;
  let runningTotal = 0;
  let runningActive = 0;
  for (let i = 0; i < length; i++) {
    const day = days[i];
    intensity[i] = max > 0 ? day.count / max : 0;
    height[i] = heightFor(day.count, max, scale);
    runningTotal += day.count;
    runningActive += day.count > 0 ? 1 : 0;
    streak = day.count > 0 ? streak + 1 : 0;
    if (day.count > bestCount) {
      bestCount = day.count;
      bestIndex = i;
    }
    prefixTotal[i] = runningTotal;
    prefixActive[i] = runningActive;
    streakAt[i] = streak;
    bestCountAt[i] = Math.max(0, bestCount);
    bestIndexAt[i] = bestIndex;
  }

  const months: MonthSpan[] = [];
  const years: YearSpan[] = [];
  for (let i = 0; i < length; i++) {
    const key = days[i].date.slice(0, 7);
    const lastMonth = months[months.length - 1];
    if (!lastMonth || lastMonth.key !== key) {
      const [year, month] = key.split('-').map(Number);
      months.push({ key, year, month, start: i, end: i, count: days[i].count });
    } else {
      lastMonth.end = i;
      lastMonth.count += days[i].count;
    }
    const yearKey = days[i].date.slice(0, 4);
    const lastYear = years[years.length - 1];
    if (!lastYear || lastYear.key !== yearKey) years.push({ key: yearKey, start: i, end: i, count: days[i].count });
    else {
      lastYear.end = i;
      lastYear.count += days[i].count;
    }
  }

  return {
    days,
    length,
    max,
    total,
    activeDays: runningActive,
    intensity,
    height,
    prefixTotal,
    prefixActive,
    streakAt,
    bestCountAt,
    bestIndexAt,
    months,
    years,
  };
}

/** Rebuilds the same model under another height scale (cheap at this data size). */
export function withHeightScale(model: ActivityModel, scale: HeightScale): ActivityModel {
  if (model.length === 0) return model;
  return buildActivityModel(model.days, scale);
}

/** Month span containing the day index, or null outside the range. */
export function monthSpanAt(model: ActivityModel, index: number): MonthSpan | null {
  if (index < 0 || index >= model.length) return null;
  for (const span of model.months) if (index >= span.start && index <= span.end) return span;
  return null;
}

/** Year span containing the day index, or null outside the range. */
export function yearSpanAt(model: ActivityModel, index: number): YearSpan | null {
  for (const span of model.years) if (index >= span.start && index <= span.end) return span;
  return null;
}

/** Default bucket count for the transport histogram. */
export const HISTOGRAM_BINS = 132;

/**
 * Contribution totals per time bucket, normalised to 0..1 — the sparkline the
 * timeline track draws. Pure so the Vue layer can use it before the 3D engine
 * has loaded.
 */
export function computeHistogram(model: ActivityModel, bins: number = HISTOGRAM_BINS): Float32Array {
  const histogram = new Float32Array(bins);
  if (model.length === 0) return histogram;
  let max = 0;
  for (let i = 0; i < model.length; i++) {
    const bucket = Math.min(bins - 1, Math.floor((i / model.length) * bins));
    histogram[bucket] += model.days[i].count;
    if (histogram[bucket] > max) max = histogram[bucket];
  }
  if (max > 0) for (let b = 0; b < bins; b++) histogram[b] /= max;
  return histogram;
}
