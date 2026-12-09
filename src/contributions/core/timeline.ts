import type { MonthSpan, YearSpan } from './model';
import type { ActivityModel } from './model';

/**
 * The timeline: the single source of truth for "when" inside the cosmos.
 *
 * A float `position` runs over day indices, so the cursor can blend smoothly
 * between two days while playing, scrubbing or flinging. Everything visual —
 * star ignition, windows lighting up, camera travel — is a pure function of
 * that position, which is what makes forward and reverse playback identical
 * in quality.
 */

/** Days per second for the ×1 speed preset. */
export const TIMELINE_BASE_RATE = 12;
/** Speed presets offered in the transport UI. */
export const TIMELINE_RATES = [TIMELINE_BASE_RATE, 24, 48, 96] as const;
/** Exponential decay (per second) applied to scrub inertia. */
export const SCRUB_DECAY = 4.6;
/** Maximum fling velocity in days per second. */
export const SCRUB_FLING_MAX = 260;
/** Inertia below this value snaps to zero. */
export const SCRUB_IDLE = 0.4;

export interface TimelineSample {
  /** Nearest integer day index. */
  index: number;
  /** Blend fraction toward the next day, 0 at the last day. */
  fraction: number;
  /** ISO date of the nearest day. */
  date: string;
  /** ISO date of the next day when blending, else null. */
  nextDate: string | null;
  /** Fractional blend of the two neighbouring counts. */
  count: number;
  /** Integer count of the nearest day. */
  dayCount: number;
  /** Activity level (0–4) of the nearest day. */
  level: number;
  /** Contributions accumulated through the nearest day. */
  totalSoFar: number;
  /** Active days accumulated through the nearest day. */
  activeDaysSoFar: number;
  /** Current streak length at the nearest day. */
  streakSoFar: number;
  /** Best day seen so far (null on an empty model). */
  bestSoFar: { index: number; date: string; count: number } | null;
  year: YearSpan | null;
  month: MonthSpan | null;
  /** 0–1 progress inside the current year span. */
  yearProgress: number;
  /** 0–1 progress across the whole timeline. */
  totalProgress: number;
}

/** Samples the model at a fractional day position. Position is clamped. */
export function sampleTimeline(model: ActivityModel, position: number): TimelineSample {
  const last = Math.max(0, model.length - 1);
  const clamped = Math.max(0, Math.min(last, position));
  if (model.length === 0 || !model.days[clamped | 0]) {
    return {
      index: 0,
      fraction: 0,
      date: '',
      nextDate: null,
      count: 0,
      dayCount: 0,
      level: 0,
      totalSoFar: 0,
      activeDaysSoFar: 0,
      streakSoFar: 0,
      bestSoFar: null,
      year: null,
      month: null,
      yearProgress: 0,
      totalProgress: 0,
    };
  }
  // Floor semantics: the cursor sits between day `index` (fraction 0) and the
  // next day (fraction 1). Integer positions land exactly on a day.
  const index = Math.min(last, Math.floor(clamped));
  const day = model.days[index];
  const nextIndex = index + 1;
  const hasNext = nextIndex < model.length;
  const fraction = hasNext ? Math.max(0, Math.min(1, clamped - index)) : 0;
  const nextDay = hasNext ? model.days[nextIndex] : null;

  const count = nextDay ? day.count + (nextDay.count - day.count) * fraction : day.count;
  const yearProgress = (() => {
    const span = model.years.find((candidate) => index >= candidate.start && index <= candidate.end);
    if (!span || span.end === span.start) return 0;
    const spanFraction = (clamped - span.start) / (span.end - span.start);
    // Round to keep float noise out of the UI.
    return Math.max(0, Math.min(1, spanFraction));
  })();

  const bestIndex = model.bestIndexAt[index];
  const bestDay = bestIndex >= 0 ? model.days[bestIndex] : null;

  return {
    index,
    fraction,
    date: day.date,
    nextDate: nextDay?.date ?? null,
    count,
    dayCount: day.count,
    level: day.level,
    totalSoFar: model.prefixTotal[index],
    activeDaysSoFar: model.prefixActive[index],
    streakSoFar: model.streakAt[index],
    bestSoFar: bestDay ? { index: bestIndex, date: bestDay.date, count: bestDay.count } : null,
    year: model.years.find((candidate) => index >= candidate.start && index <= candidate.end) ?? null,
    month: model.months.find((candidate) => index >= candidate.start && index <= candidate.end) ?? null,
    yearProgress,
    totalProgress: last > 0 ? clamped / last : 0,
  };
}

/**
 * Drives the timeline position. Autoplay, reverse playback and scrub inertia
 * all advance the same float; inertia decays exponentially and never fights
 * the autoplay (a fling pauses playback, like a scrubber in a video player).
 */
export class TimelineClock {
  position = 0;
  playing = false;
  /** 1 forward, -1 backward. */
  direction: 1 | -1 = 1;
  /** Days per second while playing. */
  rate = TIMELINE_BASE_RATE;
  /** Days per second from a fling; decays to zero. */
  velocity = 0;
  /** Number of samples (day count); bounds are [0, length - 1]. */
  length = 0;

  constructor(length = 0) {
    this.configure(length);
  }

  /** Re-binds the clock to a new model length, keeping the relative position. */
  configure(length: number, scalePosition = true): void {
    const previous = this.length;
    const max = Math.max(0, length - 1);
    if (scalePosition && previous > 1 && length > 1) {
      this.position = (this.position / (previous - 1)) * (length - 1);
    } else {
      this.position = Math.max(0, Math.min(max, this.position));
    }
    this.length = length;
  }

  play(direction: 1 | -1 = this.direction): void {
    this.direction = direction;
    this.velocity = 0;
    if (this.length > 0) this.playing = true;
    // Starting a forward run at the very end wraps to the beginning (and back).
    if (this.playing && direction === 1 && this.position >= this.length - 1) this.position = 0;
    if (this.playing && direction === -1 && this.position <= 0) this.position = Math.max(0, this.length - 1);
  }

  pause(): void {
    this.playing = false;
  }

  toggle(): boolean {
    if (this.playing) this.pause();
    else this.play();
    return this.playing;
  }

  /** Hard jump; kills inertia so the scene does not keep drifting. */
  seek(position: number): void {
    this.position = Math.max(0, Math.min(Math.max(0, this.length - 1), position));
    this.velocity = 0;
  }

  /** Relative jump (keyboard arrows, year buttons). */
  nudge(deltaDays: number): void {
    this.seek(this.position + deltaDays);
  }

  /** Starts an inertial glide from a scrub fling; pauses autoplay. */
  fling(velocity: number): void {
    const clamped = Math.max(-SCRUB_FLING_MAX, Math.min(SCRUB_FLING_MAX, velocity));
    if (Math.abs(clamped) < SCRUB_IDLE) return;
    this.playing = false;
    this.velocity = clamped;
  }

  /** Advances by `dtSeconds`; returns the new position. Clamps and stops at bounds. */
  update(dtSeconds: number): number {
    if (this.length <= 1) return this.position;
    const max = this.length - 1;
    let delta = 0;
    if (this.playing) delta += this.rate * this.direction * dtSeconds;
    if (this.velocity !== 0) {
      delta += this.velocity * dtSeconds;
      this.velocity *= Math.exp(-SCRUB_DECAY * dtSeconds);
      if (Math.abs(this.velocity) < SCRUB_IDLE) this.velocity = 0;
    }
    if (delta === 0) return this.position;
    let next = this.position + delta;
    if (next <= 0) {
      next = 0;
      if (this.direction === -1 || this.velocity < 0) {
        this.playing = false;
        this.velocity = 0;
      }
    } else if (next >= max) {
      next = max;
      if (this.direction === 1 || this.velocity > 0) {
        this.playing = false;
        this.velocity = 0;
      }
    }
    this.position = next;
    return next;
  }

  get atStart(): boolean {
    return this.position <= 0;
  }

  get atEnd(): boolean {
    return this.length <= 1 || this.position >= this.length - 1;
  }
}
