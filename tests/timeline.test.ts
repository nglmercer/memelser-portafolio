import { describe, expect, it } from 'vitest';
import type { ActivityDay } from '../src/core/activityRange';
import { buildActivityModel, HEIGHT_MAX, HEIGHT_MIN } from '../src/contributions/core/model';
import { TimelineClock, sampleTimeline } from '../src/contributions/core/timeline';

function series(count: number, counts: (i: number) => number): ActivityDay[] {
  const start = new Date('2024-01-01T12:00:00Z');
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10);
    return { date, count: counts(i), level: Math.min(4, Math.ceil(counts(i) / 25)) };
  });
}

const days = series(400, (i) => (i % 30 < 12 ? 0 : (i % 9) + 1));
const model = buildActivityModel(days);

describe('buildActivityModel', () => {
  it('accumulates prefix totals and active days', () => {
    expect(model.prefixTotal[0]).toBe(days[0].count);
    expect(model.prefixTotal[399]).toBe(days.reduce((sum, day) => sum + day.count, 0));
    let active = 0;
    for (let i = 0; i < 40; i++) if (days[i].count > 0) active++;
    expect(model.prefixActive[39]).toBe(active);
  });

  it('tracks streaks and running best', () => {
    expect(model.streakAt[0]).toBe(days[0].count > 0 ? 1 : 0);
    let streak = 0;
    let best = -1;
    let bestIndex = -1;
    for (let i = 0; i < 400; i++) {
      streak = days[i].count > 0 ? streak + 1 : 0;
      if (days[i].count > best) {
        best = days[i].count;
        bestIndex = i;
      }
      expect(model.streakAt[i]).toBe(streak);
      expect(model.bestCountAt[i]).toBe(best);
      expect(model.bestIndexAt[i]).toBe(bestIndex);
    }
  });

  it('groups months and years in order', () => {
    expect(model.years.map((span) => span.key)).toEqual(['2024', '2025']);
    expect(model.months[0].key).toBe('2024-01');
    expect(model.months[0].start).toBe(0);
    for (let i = 1; i < model.months.length; i++) {
      expect(model.months[i].start).toBe(model.months[i - 1].end + 1);
      expect(model.months[i].key > model.months[i - 1].key).toBe(true);
    }
  });

  it('maps heights into bounds and honours the scale', () => {
    for (let i = 0; i < model.length; i++) {
      expect(model.height[i]).toBeGreaterThanOrEqual(HEIGHT_MIN);
      expect(model.height[i]).toBeLessThanOrEqual(HEIGHT_MAX);
      // height lives in a Float32Array, so compare with float32 tolerance.
      if (days[i].count === 0) expect(model.height[i]).toBeCloseTo(HEIGHT_MIN, 5);
      if (days[i].count === model.max) expect(model.height[i]).toBeCloseTo(HEIGHT_MAX, 5);
    }
    const linear = buildActivityModel(days, 'linear');
    const activeIndex = days.findIndex((day) => day.count > 0);
    expect(linear.height[activeIndex]).not.toBe(model.height[activeIndex]);
    expect(buildActivityModel([], 'sqrt').length).toBe(0);
  });
});

describe('sampleTimeline', () => {
  it('returns exact day data on integer positions', () => {
    const sample = sampleTimeline(model, 10);
    expect(sample.index).toBe(10);
    expect(sample.date).toBe(days[10].date);
    expect(sample.dayCount).toBe(days[10].count);
    expect(sample.totalSoFar).toBe(model.prefixTotal[10]);
    expect(sample.nextDate).toBe(days[11].date);
    expect(sample.fraction).toBe(0);
  });

  it('blends counts between neighbouring days', () => {
    const sample = sampleTimeline(model, 10.5);
    expect(sample.index).toBe(10);
    expect(sample.fraction).toBeCloseTo(0.5);
    expect(sample.count).toBeCloseTo((days[10].count + days[11].count) / 2);
    expect(sample.nextDate).toBe(days[11].date);
  });

  it('clamps out-of-range positions', () => {
    expect(sampleTimeline(model, -5).index).toBe(0);
    const end = sampleTimeline(model, 500);
    expect(end.index).toBe(399);
    expect(end.nextDate).toBeNull();
    expect(end.totalProgress).toBe(1);
  });

  it('reports year and month spans with progress', () => {
    const sample = sampleTimeline(model, 100);
    expect(sample.year?.key).toBe('2024');
    expect(sample.month?.key).toBe('2024-04');
    expect(sample.yearProgress).toBeGreaterThan(0);
    expect(sample.yearProgress).toBeLessThan(1);
    expect(sample.bestSoFar?.index).toBe(model.bestIndexAt[100]);
  });

  it('survives an empty model', () => {
    const empty = buildActivityModel([]);
    const sample = sampleTimeline(empty, 0);
    expect(sample.year).toBeNull();
    expect(sample.bestSoFar).toBeNull();
    expect(sample.totalProgress).toBe(0);
  });
});

describe('TimelineClock', () => {
  it('advances while playing and stops at the end', () => {
    const clock = new TimelineClock(100);
    clock.play(1);
    clock.update(1);
    expect(clock.position).toBeCloseTo(12);
    clock.update(10);
    expect(clock.position).toBe(99);
    expect(clock.playing).toBe(false);
    expect(clock.atEnd).toBe(true);
  });

  it('wraps to the start when playing forward from the end', () => {
    const clock = new TimelineClock(100);
    clock.seek(99);
    clock.play(1);
    expect(clock.position).toBe(0);
    expect(clock.playing).toBe(true);
  });

  it('plays backwards and stops at the start', () => {
    const clock = new TimelineClock(100);
    clock.seek(50);
    clock.play(-1);
    clock.update(2);
    expect(clock.position).toBeCloseTo(26);
    clock.update(10);
    expect(clock.position).toBe(0);
    expect(clock.playing).toBe(false);
    expect(clock.atStart).toBe(true);
  });

  it('decays fling inertia exponentially and pauses playback', () => {
    const clock = new TimelineClock(400);
    clock.play(1);
    clock.fling(100);
    expect(clock.playing).toBe(false);
    // The first update advances by velocity * dt before the decay applies.
    const first = clock.update(0.5);
    expect(first).toBeCloseTo(50);
    clock.update(20);
    expect(clock.velocity).toBe(0);
  });

  it('keeps seek absolute and clamped, clearing inertia', () => {
    const clock = new TimelineClock(100);
    clock.fling(200);
    clock.seek(30);
    expect(clock.velocity).toBe(0);
    expect(clock.position).toBe(30);
    clock.seek(-10);
    expect(clock.position).toBe(0);
    clock.seek(1000);
    expect(clock.position).toBe(99);
  });

  it('rescales the position when the model grows', () => {
    const clock = new TimelineClock(101);
    clock.seek(50);
    clock.configure(401);
    expect(clock.position).toBeCloseTo(200);
    clock.configure(10, false);
    expect(clock.position).toBeLessThanOrEqual(9);
  });

  it('toggles play state', () => {
    const clock = new TimelineClock(100);
    expect(clock.toggle()).toBe(true);
    expect(clock.toggle()).toBe(false);
  });

  it('is inert on empty and single-day models', () => {
    const clock = new TimelineClock(1);
    clock.play(1);
    expect(clock.update(1)).toBe(0);
    expect(clock.playing).toBe(true);
    expect(clock.atEnd).toBe(true);
  });
});
