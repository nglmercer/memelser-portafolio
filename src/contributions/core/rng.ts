/**
 * Deterministic pseudo-random generation for the procedural worlds.
 *
 * Every generator in the cosmos layer must be reproducible: the same GitHub
 * snapshot plus the same seed strings have to produce byte-identical layouts
 * on every machine and every reload. All helpers here are pure functions or
 * closures over an integer state — no globals, no Math.random.
 */

export interface RandomSource {
  /** Uniform float in [0, 1). */
  next(): number;
  /** Uniform float in [min, max). */
  range(min: number, max: number): number;
  /** Uniform integer in [min, max], both ends included. */
  integer(min: number, max: number): number;
  /** Uniform pick from a non-empty array. */
  pick<T>(items: readonly T[]): T;
  /** Pick weighted by non-negative weights; zero total weight falls back to a uniform pick. */
  weighted<T>(items: readonly T[], weights: readonly number[]): T;
  /** True with the given probability in [0, 1]. */
  chance(probability: number): boolean;
  /** Uniform angle in [0, 2π). */
  angle(): number;
  /** +1 or -1. */
  sign(): 1 | -1;
  /** Approximately standard-normal value (Box–Muller). */
  gaussian(mean?: number, deviation?: number): number;
}

/** xmur3 string finaliser — turns an arbitrary label into a 32-bit seed. */
export function hashString(text: string): number {
  let hash = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 3432918353);
    hash = (hash << 13) | (hash >>> 19);
  }
  hash = Math.imul(hash ^ (hash >>> 16), 2246822507);
  hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
  return (hash ^ (hash >>> 16)) >>> 0;
}

/** Classic mulberry32 — small, fast, good enough for layout jitter. */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mixes several integers into one 32-bit seed (FNV-1a rounds). */
export function hashCombine(...values: number[]): number {
  let hash = 2166136261 >>> 0;
  for (const value of values) {
    hash ^= Math.imul(value | 0, 16777619);
    hash = (hash << 13) | (hash >>> 19);
  }
  return hash >>> 0;
}

/** Builds a seeded random source. String seeds are hashed first. */
export function createRandom(seed: string | number): RandomSource {
  const next = mulberry32(typeof seed === 'string' ? hashString(seed) : seed >>> 0);
  const source: RandomSource = {
    next,
    range(min, max) {
      return min + (max - min) * next();
    },
    integer(min, max) {
      return Math.min(max, min + Math.floor(next() * (max - min + 1)));
    },
    pick<T>(items: readonly T[]): T {
      return items[Math.min(items.length - 1, Math.floor(next() * items.length))];
    },
    weighted<T>(items: readonly T[], weights: readonly number[]): T {
      let total = 0;
      for (const weight of weights) total += Math.max(0, weight);
      if (total <= 0) return source.pick(items);
      let threshold = next() * total;
      for (let i = 0; i < items.length; i++) {
        threshold -= Math.max(0, weights[i]);
        if (threshold <= 0) return items[i];
      }
      return items[items.length - 1];
    },
    chance(probability) {
      return next() < probability;
    },
    angle() {
      return next() * Math.PI * 2;
    },
    sign() {
      return next() < 0.5 ? -1 : 1;
    },
    gaussian(mean = 0, deviation = 1) {
      // Box–Muller; the log guard keeps the radius away from exactly zero.
      const u1 = Math.max(1e-7, next());
      const u2 = next();
      const radius = Math.sqrt(-2 * Math.log(u1));
      return mean + deviation * radius * Math.cos(2 * Math.PI * u2);
    },
  };
  return source;
}

/** Fisher–Yates shuffle in place; returns the same array for chaining. */
export function shuffle<T>(source: RandomSource, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(source.next() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/**
 * Per-index jitter that does not need a stored RandomSource: useful when a
 * layout loop wants a stable pseudo-random value for day i without threading
 * a generator through every helper. Deterministic for a given seed and index.
 */
export function jitterAt(seed: number, index: number): number {
  return mulberry32(hashCombine(seed, index))();
}
