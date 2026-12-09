/**
 * Adaptive quality: watches frame times and steps canvas resolution (and
 * heavy extras) down or up so the cosmos stays smooth on weak GPUs without
 * dumbing itself down on strong ones.
 */

export type QualityLevel = 'high' | 'medium' | 'low';

export interface QualityProfile {
  level: QualityLevel;
  /** texels per CSS pixel multiplier applied on top of devicePixelRatio. */
  resolutionScale: number;
  /** Bloom pass enabled. */
  bloom: boolean;
  /** Star twinkle shader path (cheap, but disabled on low). */
  twinkle: boolean;
  /** Decorative arm star count multiplier. */
  dressingScale: number;
}

export const QUALITY_PROFILES: Record<QualityLevel, QualityProfile> = {
  high: { level: 'high', resolutionScale: 1, bloom: true, twinkle: true, dressingScale: 1 },
  medium: { level: 'medium', resolutionScale: 0.8, bloom: true, twinkle: true, dressingScale: 0.7 },
  low: { level: 'low', resolutionScale: 0.62, bloom: false, twinkle: false, dressingScale: 0.4 },
};

/** Milliseconds above which a frame counts as "slow". */
const SLOW_FRAME_MS = 23;
/** Milliseconds below which a frame counts as "fast". */
const FAST_FRAME_MS = 13.5;
/** Consecutive slow/fast frames before stepping quality. */
const STEADY_FRAMES = 70;

export class QualityMonitor {
  private slowStreak = 0;
  private fastStreak = 0;
  private level: QualityLevel = 'high';
  /** Set from outside (e.g. a data-saver preference); freezes the monitor. */
  manual = false;
  onLevelChanged: ((profile: QualityProfile) => void) | null = null;

  /** Seeds the starting level before any frames are seen. */
  start(level: QualityLevel): void {
    this.level = level;
  }

  get profile(): QualityProfile {
    return QUALITY_PROFILES[this.level];
  }

  /** Feed one frame duration in ms. */
  sample(deltaMs: number): void {
    if (this.manual || deltaMs <= 0 || deltaMs > 1000) return;
    if (deltaMs > SLOW_FRAME_MS) {
      this.slowStreak++;
      this.fastStreak = 0;
    } else if (deltaMs < FAST_FRAME_MS) {
      this.fastStreak++;
      this.slowStreak = 0;
    } else {
      this.slowStreak = 0;
      this.fastStreak = 0;
    }
    if (this.slowStreak >= STEADY_FRAMES) this.stepDown();
    else if (this.fastStreak >= STEADY_FRAMES * 2) this.stepUp();
  }

  stepDown(): void {
    this.slowStreak = 0;
    if (this.level === 'high') this.setLevel('medium');
    else if (this.level === 'medium') this.setLevel('low');
  }

  stepUp(): void {
    this.fastStreak = 0;
    if (this.level === 'low') this.setLevel('medium');
    else if (this.level === 'medium') this.setLevel('high');
  }

  /** Initial guess from the device before any frames are seen. */
  static initialLevel(): QualityLevel {
    if (typeof navigator === 'undefined') return 'high';
    const cores = navigator.hardwareConcurrency ?? 8;
    const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
    if (cores <= 4 || memory <= 4) return 'medium';
    return 'high';
  }

  private setLevel(level: QualityLevel): void {
    if (this.level === level) return;
    this.level = level;
    this.onLevelChanged?.(QUALITY_PROFILES[level]);
  }
}
