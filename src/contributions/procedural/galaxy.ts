import { createRandom } from '../core/rng';
import type { ActivityModel } from '../core/model';

/**
 * Galaxy layout — the procedural "galaxia del tiempo", redesigned for
 * legibility:
 *
 * - ONE FULL TURN PER YEAR. The timeline spiral is Archimedean with constant
 *   ring spacing, so each loop of the spiral is exactly one year of history.
 *   Reading the scale is trivial: count the rings. Year gates line up along a
 *   single radial spoke, like growth rings in a tree trunk.
 * - The first year starts at a generous core radius so early history is not
 *   crushed into a microscopic coil.
 * - Decorative populations hug the arm tightly: companions near the data arm,
 *   a dim mirror arm, a dense central bulge. No detached dust clouds floating
 *   in empty space — nebula glow rides the arms themselves.
 *
 * Pure: same (model, seed) → identical arrays, always.
 */

export const GALAXY_SEED = 'memelser-cosmos-galaxy-v2-rings';
/** Radius of the first year's ring. */
export const GALAXY_RADIUS_START = 1.9;
/** Constant radial spacing between successive year rings. */
export const GALAXY_RING_GAP = 1.45;
export const GALAXY_COMPANION_STARS = 420;
export const GALAXY_MIRROR_STARS = 520;
export const GALAXY_CORE_STARS = 380;
export const GALAXY_HALO_STARS = 200;
export const GALAXY_DUST_COUNT = 72;

const TAU = Math.PI * 2;

export interface StarSet {
  positions: Float32Array;
  size: Float32Array;
  intensity: Float32Array;
  seed: Float32Array;
  count: number;
}

export interface GalaxyYearGate {
  index: number;
  key: string;
  x: number;
  y: number;
  z: number;
  angle: number;
  radius: number;
  labelX: number;
  labelY: number;
  labelZ: number;
}

export interface GalaxyMonthMark {
  index: number;
  key: string;
  x: number;
  y: number;
  z: number;
}

export interface GalaxyDust {
  positions: Float32Array;
  scale: Float32Array;
  glow: Float32Array;
  seed: Float32Array;
  count: number;
}

export interface GalaxyLayout {
  days: number;
  stars: StarSet;
  level: Uint8Array;
  pathPositions: Float32Array;
  companions: StarSet;
  mirror: StarSet;
  core: StarSet;
  halo: StarSet;
  dust: GalaxyDust;
  yearGates: GalaxyYearGate[];
  monthMarks: GalaxyMonthMark[];
  radius: number;
  /** Number of year turns in the spiral. */
  turns: number;
  /** Unwrapped angle of the outermost day. */
  thetaMax: number;
  /** Constant radial gap between rings. */
  ringGap: number;
}

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

/** Archimedean radius: constant separation per turn. */
export function galaxyRadiusAt(theta: number): number {
  return GALAXY_RADIUS_START + (theta / TAU) * GALAXY_RING_GAP;
}

/** Very slight dish tilt so the disk is not laser-flat. */
export function galaxyWarpAt(theta: number, radius: number): number {
  return Math.sin(theta + 0.6) * 0.05 * Math.min(1, radius / 6);
}

export function galaxyPointAt(theta: number, out: Point3): Point3 {
  const radius = galaxyRadiusAt(theta);
  out.x = Math.cos(theta) * radius;
  out.y = galaxyWarpAt(theta, radius);
  out.z = Math.sin(theta) * radius;
  return out;
}

function createStarSet(count: number): StarSet {
  return {
    positions: new Float32Array(count * 3),
    size: new Float32Array(count),
    intensity: new Float32Array(count),
    seed: new Float32Array(count),
    count,
  };
}

/** Interpolated spiral position for a fractional day index. */
export function galaxyPositionAt(layout: GalaxyLayout, position: number, out: Point3): Point3 {
  if (layout.days === 0) {
    out.x = 0;
    out.y = 0;
    out.z = 0;
    return out;
  }
  const last = layout.days - 1;
  const clamped = Math.max(0, Math.min(last, position));
  const index = Math.min(last, Math.floor(clamped));
  const next = Math.min(last, index + 1);
  const fraction = layout.days > 1 && index < last ? clamped - index : 0;
  const a = index * 3;
  const b = next * 3;
  const path = layout.pathPositions;
  out.x = path[a] + (path[b] - path[a]) * fraction;
  out.y = path[a + 1] + (path[b + 1] - path[a + 1]) * fraction;
  out.z = path[a + 2] + (path[b + 2] - path[a + 2]) * fraction;
  return out;
}

/**
 * Builds the galaxy. Each year span occupies exactly one full turn: inside a
 * year, angle advances linearly with the days of that span, so every year —
 * even partial edge years — reads as one complete ring.
 */
export function buildGalaxyLayout(model: ActivityModel, seed: string | number = GALAXY_SEED): GalaxyLayout {
  const length = model.length;
  const stars = createStarSet(length);
  const pathPositions = new Float32Array(length * 3);
  const level = new Uint8Array(length);
  const starRandom = createRandom(`${seed}-stars`);
  const point: Point3 = { x: 0, y: 0, z: 0 };

  const yearCount = Math.max(1, model.years.length);
  // theta for each day: turn index of its year + fraction inside the year.
  const thetaByDay = new Float32Array(length);
  for (let y = 0; y < model.years.length; y++) {
    const span = model.years[y];
    const count = Math.max(1, span.end - span.start);
    for (let i = span.start; i <= span.end && i < length; i++) {
      thetaByDay[i] = (y + (i - span.start) / count) * TAU;
    }
  }
  const thetaMax = yearCount * TAU;

  for (let i = 0; i < length; i++) {
    const theta = thetaByDay[i];
    const radius = galaxyRadiusAt(theta);
    galaxyPointAt(theta, point);
    pathPositions[i * 3] = point.x;
    pathPositions[i * 3 + 1] = point.y;
    pathPositions[i * 3 + 2] = point.z;

    const intensity = model.intensity[i];
    level[i] = Math.max(0, Math.min(4, model.days[i].level));

    // Tight jitter: the arm is a thin readable thread, not a diffuse cloud.
    const across = starRandom.gaussian(0, 0.075);
    const along = starRandom.gaussian(0, 0.045);
    const vertical = starRandom.gaussian(0, 0.045);
    const cosTheta = Math.cos(theta);
    const sinTheta = Math.sin(theta);
    const lift = Math.pow(intensity, 0.8) * 0.3;
    stars.positions[i * 3] = point.x + cosTheta * across - sinTheta * along;
    stars.positions[i * 3 + 1] = point.y + lift + vertical;
    stars.positions[i * 3 + 2] = point.z + sinTheta * across + cosTheta * along;
    stars.intensity[i] = intensity;
    stars.size[i] = (0.085 + 0.19 * Math.pow(intensity, 0.6)) * (level[i] >= 4 ? 1.25 : 1);
    stars.seed[i] = starRandom.next();
  }

  // ---- Dressing populations ------------------------------------------------
  const companion = createStarSet(GALAXY_COMPANION_STARS);
  const mirror = createStarSet(GALAXY_MIRROR_STARS);
  const core = createStarSet(GALAXY_CORE_STARS);
  const halo = createStarSet(GALAXY_HALO_STARS);
  const companionRandom = createRandom(`${seed}-companion`);
  const mirrorRandom = createRandom(`${seed}-mirror`);
  const coreRandom = createRandom(`${seed}-core`);
  const haloRandom = createRandom(`${seed}-halo`);

  const scatterAlongArm = (set: StarSet, random: typeof companionRandom, phase: number, width: number, dim: number): void => {
    for (let i = 0; i < set.count; i++) {
      const u = random.next();
      const theta = u * thetaMax + phase;
      const radius = galaxyRadiusAt(u * thetaMax) + random.gaussian(0, width);
      const cosTheta = Math.cos(theta);
      const sinTheta = Math.sin(theta);
      const thin = random.gaussian(0, 0.06);
      set.positions[i * 3] = cosTheta * radius;
      set.positions[i * 3 + 1] = galaxyWarpAt(theta, radius) + thin;
      set.positions[i * 3 + 2] = sinTheta * radius;
      set.intensity[i] = dim * (0.35 + 0.65 * random.next());
      set.size[i] = 0.045 + 0.1 * Math.pow(random.next(), 2.2);
      set.seed[i] = random.next();
    }
  };
  scatterAlongArm(companion, companionRandom, 0, 0.16, 0.5);
  scatterAlongArm(mirror, mirrorRandom, Math.PI, 0.2, 0.5);

  for (let i = 0; i < core.count; i++) {
    const radius = Math.abs(coreRandom.gaussian(0, GALAXY_RADIUS_START * 0.4));
    const theta = coreRandom.angle();
    core.positions[i * 3] = Math.cos(theta) * radius;
    core.positions[i * 3 + 1] = coreRandom.gaussian(0, 0.09 + radius * 0.05);
    core.positions[i * 3 + 2] = Math.sin(theta) * radius;
    core.intensity[i] = 0.5 + 0.5 * coreRandom.next();
    core.size[i] = 0.06 + 0.12 * Math.pow(coreRandom.next(), 1.8);
    core.seed[i] = coreRandom.next();
  }

  // Halo: sparse, dim, and strictly INSIDE the disk — no far-flung strays.
  const outerRadius = galaxyRadiusAt(thetaMax);
  for (let i = 0; i < halo.count; i++) {
    const radius = Math.sqrt(haloRandom.next()) * outerRadius * 0.96;
    const theta = haloRandom.angle();
    halo.positions[i * 3] = Math.cos(theta) * radius;
    halo.positions[i * 3 + 1] = haloRandom.gaussian(0, 0.16);
    halo.positions[i * 3 + 2] = Math.sin(theta) * radius;
    halo.intensity[i] = 0.1 + 0.16 * haloRandom.next();
    halo.size[i] = 0.03 + 0.05 * haloRandom.next();
    halo.seed[i] = haloRandom.next();
  }

  // ---- Nebula glow: small soft billboards riding the arms themselves --------
  const dustRandom = createRandom(`${seed}-dust`);
  const dust: GalaxyDust = {
    positions: new Float32Array(GALAXY_DUST_COUNT * 3),
    scale: new Float32Array(GALAXY_DUST_COUNT),
    glow: new Float32Array(GALAXY_DUST_COUNT),
    seed: new Float32Array(GALAXY_DUST_COUNT),
    count: GALAXY_DUST_COUNT,
  };
  for (let i = 0; i < GALAXY_DUST_COUNT; i++) {
    const u = (i + dustRandom.next() * 0.7) / GALAXY_DUST_COUNT;
    const theta = u * thetaMax + (i % 3 === 2 ? Math.PI : 0);
    const radius = galaxyRadiusAt(u * thetaMax) + dustRandom.gaussian(0, 0.14);
    dust.positions[i * 3] = Math.cos(theta) * radius;
    dust.positions[i * 3 + 1] = galaxyWarpAt(theta, radius) - 0.06;
    dust.positions[i * 3 + 2] = Math.sin(theta) * radius;
    dust.scale[i] = dustRandom.range(0.5, 1.05);
    dust.glow[i] = 0.14 + 0.2 * dustRandom.next();
    dust.seed[i] = dustRandom.next();
  }

  // ---- Year gates: every year starts on the same radial spoke ---------------
  const yearGates: GalaxyYearGate[] = model.years.map((span, y) => {
    const theta = y * TAU;
    const radius = galaxyRadiusAt(theta);
    galaxyPointAt(theta, point);
    const labelRadius = radius + 0.55;
    return {
      index: span.start,
      key: span.key,
      x: point.x,
      y: point.y,
      z: point.z,
      angle: theta,
      radius,
      labelX: Math.cos(theta) * labelRadius,
      labelY: galaxyWarpAt(theta, radius) + 0.34,
      labelZ: Math.sin(theta) * labelRadius,
    };
  });

  // ---- Month beads at each month start --------------------------------------
  const monthMarks: GalaxyMonthMark[] = model.months.map((span) => {
    const theta = thetaByDay[Math.min(length - 1, span.start)];
    galaxyPointAt(theta, point);
    return { index: span.start, key: span.key, x: point.x, y: point.y + 0.02, z: point.z };
  });

  return {
    days: length,
    stars,
    level,
    pathPositions,
    companions: companion,
    mirror,
    core,
    halo,
    dust,
    yearGates,
    monthMarks,
    radius: outerRadius + 0.7,
    turns: yearCount,
    thetaMax,
    ringGap: GALAXY_RING_GAP,
  };
}
