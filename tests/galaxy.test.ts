import { describe, expect, it } from 'vitest';
import { buildActivityModel } from '../src/contributions/core/model';
import {
  buildGalaxyLayout,
  galaxyPointAt,
  galaxyPositionAt,
  galaxyRadiusAt,
  GALAXY_COMPANION_STARS,
  GALAXY_CORE_STARS,
  GALAXY_DUST_COUNT,
  GALAXY_HALO_STARS,
  GALAXY_MIRROR_STARS,
  GALAXY_RING_GAP,
  GALAXY_RADIUS_START,
} from '../src/contributions/procedural/galaxy';
import data from '../public/github-data.json';
import type { GithubData } from '../src/types';

const TAU = Math.PI * 2;
const model = buildActivityModel((data as unknown as GithubData).history);
const layout = buildGalaxyLayout(model);
const point = { x: 0, y: 0, z: 0 };

describe('buildGalaxyLayout (ring-per-year galaxy)', () => {
  it('places one star per day on the spiral path', () => {
    expect(layout.stars.count).toBe(model.length);
    expect(layout.pathPositions.length).toBe(model.length * 3);
    for (let i = 0; i < model.length; i += 97) {
      galaxyPositionAt(layout, i, point);
      const dx = layout.stars.positions[i * 3] - point.x;
      const dz = layout.stars.positions[i * 3 + 2] - point.z;
      expect(Math.hypot(dx, dz)).toBeLessThan(0.8);
    }
  });

  it('uses exactly one full turn per year', () => {
    expect(layout.turns).toBe(model.years.length);
    expect(layout.thetaMax).toBeCloseTo(model.years.length * TAU, 6);
  });

  it('spaces rings uniformly (Archimedean spiral)', () => {
    expect(galaxyRadiusAt(0)).toBeCloseTo(GALAXY_RADIUS_START, 6);
    expect(galaxyRadiusAt(TAU)).toBeCloseTo(GALAXY_RADIUS_START + GALAXY_RING_GAP, 6);
    expect(galaxyRadiusAt(2 * TAU) - galaxyRadiusAt(TAU)).toBeCloseTo(GALAXY_RING_GAP, 6);
  });

  it('aligns every year gate on the same radial spoke', () => {
    expect(layout.yearGates.length).toBe(model.years.length);
    for (let y = 0; y < layout.yearGates.length; y++) {
      const gate = layout.yearGates[y];
      expect(gate.angle).toBeCloseTo(y * TAU, 5);
      // Same spoke: x positive, z ≈ 0 for all gates.
      expect(Math.abs(Math.atan2(gate.z, gate.x))).toBeLessThan(0.01);
      expect(gate.radius).toBeCloseTo(GALAXY_RADIUS_START + y * GALAXY_RING_GAP, 5);
    }
  });

  it('keeps every year inside its own ring band', () => {
    for (let y = 0; y < model.years.length; y++) {
      const span = model.years[y];
      const inner = GALAXY_RADIUS_START + y * GALAXY_RING_GAP - 0.35;
      const outer = GALAXY_RADIUS_START + (y + 1) * GALAXY_RING_GAP + 0.35;
      for (let i = span.start; i <= Math.min(span.end, span.start + 40); i++) {
        const radius = Math.hypot(layout.pathPositions[i * 3], layout.pathPositions[i * 3 + 2]);
        expect(radius).toBeGreaterThanOrEqual(inner);
        expect(radius).toBeLessThanOrEqual(outer);
      }
    }
  });

  it('keeps decorative populations inside the disk (no detached clouds)', () => {
    const limit = layout.radius + 0.01;
    for (const set of [layout.companions, layout.mirror, layout.core, layout.halo]) {
      for (let i = 0; i < set.count; i++) {
        const radius = Math.hypot(set.positions[i * 3], set.positions[i * 3 + 2]);
        expect(radius).toBeLessThan(limit);
      }
    }
    for (let i = 0; i < layout.dust.count; i++) {
      const radius = Math.hypot(layout.dust.positions[i * 3], layout.dust.positions[i * 3 + 2]);
      expect(radius).toBeLessThan(limit);
      expect(layout.dust.scale[i]).toBeLessThan(1.2);
    }
  });

  it('sizes populations from the exported constants', () => {
    expect(layout.companions.count).toBe(GALAXY_COMPANION_STARS);
    expect(layout.mirror.count).toBe(GALAXY_MIRROR_STARS);
    expect(layout.core.count).toBe(GALAXY_CORE_STARS);
    expect(layout.halo.count).toBe(GALAXY_HALO_STARS);
    expect(layout.dust.count).toBe(GALAXY_DUST_COUNT);
  });

  it('interpolates smoothly along the path', () => {
    galaxyPositionAt(layout, 100.5, point);
    galaxyPointAt(0, { x: 0, y: 0, z: 0 });
    expect(Number.isFinite(point.x)).toBe(true);
    const radius = Math.hypot(point.x, point.z);
    expect(radius).toBeGreaterThan(GALAXY_RADIUS_START * 0.8);
  });

  it('is deterministic', () => {
    const again = buildGalaxyLayout(model);
    expect(Array.from(again.stars.positions.slice(0, 30))).toEqual(Array.from(layout.stars.positions.slice(0, 30)));
  });
});
