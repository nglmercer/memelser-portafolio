/**
 * Cheap deterministic value noise, used for nebula clouds, city-site variety
 * and star-field dressing. Everything is seeded and repeatable so the worlds
 * rebuild identically after a theme change or a data sync.
 */

/** Hashes two coordinates plus a seed into [0, 1). */
export function hash2(x: number, y: number, seed: number): number {
  let h = seed ^ Math.imul(x | 0, 0x9e3779b1) ^ Math.imul(y | 0, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Smooth 2D value noise in [0, 1] with quintic interpolation. */
export function valueNoise2(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const tx = fade(x - xi);
  const ty = fade(y - yi);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return lerp(lerp(a, b, tx), lerp(c, d, tx), ty);
}

/**
 * Fractal Brownian motion over value noise, normalised to [0, 1].
 * `octaves` between 1 and 8 keeps the loop bounded.
 */
export function fbm2(x: number, y: number, seed: number, octaves = 4, lacunarity = 2.03, gain = 0.5): number {
  const layers = Math.max(1, Math.min(8, Math.round(octaves)));
  let sum = 0;
  let amplitude = 1;
  let frequency = 1;
  let norm = 0;
  for (let i = 0; i < layers; i++) {
    sum += amplitude * valueNoise2(x * frequency, y * frequency, seed + i * 1013);
    norm += amplitude;
    amplitude *= gain;
    frequency *= lacunarity;
  }
  return sum / norm;
}

/** Ridged variant in [0, 1]: sharp crests, good for dust filaments. */
export function ridged2(x: number, y: number, seed: number, octaves = 4): number {
  const layers = Math.max(1, Math.min(8, Math.round(octaves)));
  let sum = 0;
  let amplitude = 1;
  let frequency = 1;
  let norm = 0;
  for (let i = 0; i < layers; i++) {
    const n = valueNoise2(x * frequency, y * frequency, seed + i * 7717);
    sum += amplitude * (1 - Math.abs(2 * n - 1));
    norm += amplitude;
    amplitude *= 0.52;
    frequency *= 2.07;
  }
  return sum / norm;
}

/**
 * Domain-warped fbm — the classic nebula look. Two fbm passes displace the
 * sample point before a third samples it.
 */
export function warpedFbm2(x: number, y: number, seed: number, warp = 0.9, octaves = 4): number {
  const wx = fbm2(x + 5.2, y + 1.3, seed ^ 0x51ab, octaves);
  const wy = fbm2(x - 3.7, y + 9.1, seed ^ 0x9d2c, octaves);
  return fbm2(x + warp * wx, y + warp * wy, seed, octaves);
}

/** 1D smooth noise in [0, 1] — useful for meandering paths and camera sway. */
export function valueNoise1(x: number, seed: number): number {
  const xi = Math.floor(x);
  const tx = fade(x - xi);
  const a = hash2(xi, 1013904223, seed);
  const b = hash2(xi + 1, 1013904223, seed);
  return lerp(a, b, tx);
}
