import { describe, expect, it } from 'vitest';
import { fbm2, ridged2, valueNoise1, valueNoise2, warpedFbm2 } from '../src/contributions/core/noise';
import { createRandom, hashCombine, hashString, jitterAt, mulberry32, shuffle } from '../src/contributions/core/rng';

describe('rng', () => {
  it('is deterministic for the same seed', () => {
    const a = createRandom('galaxy-2026');
    const b = createRandom('galaxy-2026');
    const sequenceA = Array.from({ length: 64 }, () => a.next());
    const sequenceB = Array.from({ length: 64 }, () => b.next());
    expect(sequenceA).toEqual(sequenceB);
  });

  it('diverges for different seeds', () => {
    const a = createRandom('galaxy');
    const b = createRandom('city');
    const first = Array.from({ length: 16 }, () => a.next());
    const second = Array.from({ length: 16 }, () => b.next());
    expect(first).not.toEqual(second);
  });

  it('keeps numeric and string seeds stable across runs', () => {
    expect(Array.from({ length: 8 }, createRandom(42).next)).toEqual(
      Array.from({ length: 8 }, createRandom(42).next),
    );
  });

  it('bounds range and integer calls', () => {
    const rng = createRandom('bounds');
    for (let i = 0; i < 500; i++) {
      const value = rng.range(-3.5, 7.5);
      expect(value).toBeGreaterThanOrEqual(-3.5);
      expect(value).toBeLessThan(7.5);
      const int = rng.integer(2, 5);
      expect(int).toBeGreaterThanOrEqual(2);
      expect(int).toBeLessThanOrEqual(5);
      expect(Number.isInteger(int)).toBe(true);
    }
  });

  it('picks inside the array and respects weights at the extremes', () => {
    const rng = createRandom('picks');
    const items = ['a', 'b', 'c'] as const;
    for (let i = 0; i < 200; i++) expect(items).toContain(rng.pick(items));
    const weighted = rng.weighted(['x', 'y'], [1000, 0.0001]);
    expect(['x', 'y']).toContain(weighted);
    expect(rng.weighted(items, [0, 0, 0])).toBe('c');
    expect(rng.chance(0)).toBe(false);
    expect(rng.chance(1)).toBe(true);
  });

  it('produces unit-ish angles and gaussian spread', () => {
    const rng = createRandom('angles');
    for (let i = 0; i < 200; i++) {
      const angle = rng.angle();
      expect(angle).toBeGreaterThanOrEqual(0);
      expect(angle).toBeLessThan(Math.PI * 2);
    }
    const rngG = createRandom('gauss');
    let sum = 0;
    let squared = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) {
      const value = rngG.gaussian(0, 1);
      sum += value;
      squared += value * value;
    }
    const mean = sum / n;
    const variance = squared / n - mean * mean;
    expect(Math.abs(mean)).toBeLessThan(0.12);
    expect(variance).toBeGreaterThan(0.75);
    expect(variance).toBeLessThan(1.3);
  });

  it('shuffles without losing elements', () => {
    const rng = createRandom('shuffle');
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    shuffle(rng, items);
    expect([...items].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('hashes strings and mixes integers deterministically', () => {
    expect(hashString('nglmercer')).toBe(hashString('nglmercer'));
    expect(hashString('nglmercer')).not.toBe(hashString('memelser'));
    expect(hashString('')).toBe(hashString(''));
    expect(hashCombine(1, 2, 3)).toBe(hashCombine(1, 2, 3));
    expect(hashCombine(1, 2, 3)).not.toBe(hashCombine(3, 2, 1));
    expect(jitterAt(7, 11)).toBe(jitterAt(7, 11));
    expect(jitterAt(7, 11)).not.toBe(jitterAt(7, 12));
    expect(mulberry32(hashString('x'))()).toBe(mulberry32(hashString('x'))());
  });
});

describe('noise', () => {
  it('is deterministic and bounded', () => {
    for (let i = 0; i < 300; i++) {
      const x = i * 0.731;
      const y = i * 1.317;
      for (const value of [valueNoise2(x, y, 99), fbm2(x, y, 99), ridged2(x, y, 99), warpedFbm2(x, y, 99), valueNoise1(x, 99)]) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
        expect(Number.isFinite(value)).toBe(true);
      }
    }
  });

  it('returns identical values for identical inputs', () => {
    expect(valueNoise2(3.2, 4.7, 5)).toBe(valueNoise2(3.2, 4.7, 5));
    expect(fbm2(1.1, 2.2, 7, 5)).toBe(fbm2(1.1, 2.2, 7, 5));
  });

  it('is continuous — nearby samples stay close', () => {
    const base = valueNoise2(10.0, 10.0, 31);
    const close = valueNoise2(10.001, 10.002, 31);
    const far = valueNoise2(10.5, 10.5, 31);
    expect(Math.abs(close - base)).toBeLessThan(Math.abs(far - base) + 0.05);
  });

  it('changes with the seed', () => {
    expect(valueNoise2(5.5, 5.5, 1)).not.toBeCloseTo(valueNoise2(5.5, 5.5, 2), 6);
  });
});
