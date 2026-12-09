import { describe, expect, it } from 'vitest';
import { BuildSprings } from '../src/contributions/scene/buildSprings';

describe('BuildSprings', () => {
  it('rests until a target changes', () => {
    const springs = new BuildSprings(10);
    expect(springs.step(1 / 60)).toBe(0);
    expect(springs.liveCount).toBe(0);
    springs.setTarget(3, 1);
    expect(springs.target(3)).toBe(1);
    expect(springs.liveCount).toBe(1);
  });

  it('rises to the target and settles at exactly 1', () => {
    const springs = new BuildSprings(4);
    springs.setTarget(0, 1);
    for (let i = 0; i < 600; i++) springs.step(1 / 60);
    expect(springs.value[0]).toBe(1);
    expect(springs.liveCount).toBe(0);
    expect(springs.value[1]).toBe(0);
  });

  it('overshoots once (underdamped), never below the ground', () => {
    const springs = new BuildSprings(2);
    springs.setTarget(0, 1);
    let peak = 0;
    let troughAfterPeak = 1;
    for (let i = 0; i < 600; i++) {
      springs.step(1 / 60);
      const value = springs.value[0];
      if (value > peak) peak = value;
      else troughAfterPeak = Math.min(troughAfterPeak, value);
      expect(value).toBeGreaterThanOrEqual(0);
    }
    expect(peak).toBeGreaterThan(1.08);
    expect(peak).toBeLessThan(1.3);
    expect(springs.value[0]).toBe(1);
    expect(troughAfterPeak).toBeLessThan(1);
  });

  it('unbuilds back to zero when the target flips', () => {
    const springs = new BuildSprings(3);
    springs.setTarget(1, 1);
    for (let i = 0; i < 300; i++) springs.step(1 / 60);
    expect(springs.value[1]).toBe(1);
    springs.setTarget(1, 0);
    for (let i = 0; i < 300; i++) springs.step(1 / 60);
    expect(springs.value[1]).toBe(0);
    expect(springs.liveCount).toBe(0);
  });

  it('survives huge time steps without exploding', () => {
    const springs = new BuildSprings(1);
    springs.setTarget(0, 1);
    springs.step(1000);
    springs.step(1e9);
    for (let i = 0; i < 600; i++) springs.step(1 / 60);
    expect(Number.isFinite(springs.value[0])).toBe(true);
    expect(springs.value[0]).toBe(1);
  });

  it('settles instantly on demand and reports moving channels', () => {
    const springs = new BuildSprings(5);
    springs.settle(2, 1);
    expect(springs.value[2]).toBe(1);
    expect(springs.liveCount).toBe(0);
    springs.wakeRange(0, 4);
    expect(springs.liveCount).toBe(0);
    springs.setTarget(4, 1);
    let reported: number[] = [];
    springs.step(1 / 60, (index) => reported.push(index));
    expect(reported).toEqual([4]);
  });
});
