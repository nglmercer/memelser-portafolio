import type { ActivityDay } from '../core/activityRange';
import {
  buildTerrain,
  heightRatio,
  scaleTicks,
  type HeightScale,
  type Terrain,
  type TerrainCell,
} from './terrainModel';

export interface ConstellationNode extends TerrainCell {
  x: number;
  z: number;
  row: number;
  column: number;
  direction: 1 | -1;
  rowCenter: number;
  y: number;
  orbitRadius: number;
  tiltX: number;
  tiltZ: number;
  angle: number;
  angularSpeed: number;
  height: number;
  radius: number;
  intensity: number;
}

export interface ConstellationLayout extends Terrain {
  cells: ConstellationNode[];
  rows: number;
  columns: number;
  width: number;
  depth: number;
}

export const CONSTELLATION_MIN_HEIGHT = 0.055;
export const CONSTELLATION_MAX_HEIGHT = 1.62;
export const CONSTELLATION_NODE_MIN_RADIUS = 0.009;
export const CONSTELLATION_NODE_MAX_RADIUS = 0.038;
export const CONSTELLATION_MIN_ORBIT_RADIUS = 1.02;
export const CONSTELLATION_MAX_ORBIT_RADIUS = 1.72;
export const CONSTELLATION_BASE_ANGULAR_SPEED = 0.000092;
export const CONSTELLATION_ACTIVITY_ANGULAR_SPEED = 0.000018;

const TAU = Math.PI * 2;
const ORBIT_TILTS: readonly (readonly [number, number])[] = [
  [0.88, -0.62],
  [-0.88, 0.62],
  [0.18, Math.PI / 2],
];

export function constellationOrbitPoint(
  radius: number,
  angle: number,
  centerY: number,
  tiltX: number,
  tiltZ: number,
): [number, number, number] {
  const localX = Math.cos(angle) * radius;
  const localZ = Math.sin(angle) * radius;
  const cosX = Math.cos(tiltX);
  const sinX = Math.sin(tiltX);
  const cosZ = Math.cos(tiltZ);
  const sinZ = Math.sin(tiltZ);
  const x1 = localX;
  const y1 = -sinX * localZ;
  const z1 = cosX * localZ;
  return [cosZ * x1 - sinZ * y1, centerY + sinZ * x1 + cosZ * y1, z1];
}

export function constellationHeightFor(count: number, max: number, scale: HeightScale = 'sqrt'): number {
  if (count === 0 || max === 0) return CONSTELLATION_MIN_HEIGHT;
  return (
    CONSTELLATION_MIN_HEIGHT + (CONSTELLATION_MAX_HEIGHT - CONSTELLATION_MIN_HEIGHT) * heightRatio(count, max, scale)
  );
}

export function buildConstellationLayout(days: ActivityDay[], scale: HeightScale = 'sqrt'): ConstellationLayout {
  const terrain = buildTerrain(days, scale);
  if (!terrain.cells.length) {
    return { cells: [], weeks: 0, max: 0, total: 0, rows: 0, columns: 0, width: 0, depth: 0 };
  }

  const monthKeys = [...new Set(terrain.cells.map((cell) => cell.date.slice(0, 7)))];
  const rows = monthKeys.length;
  const monthIndex = new Map(monthKeys.map((month, index) => [month, index]));
  const cells = terrain.cells.map((cell) => {
    const month = cell.date.slice(0, 7);
    const ring = monthIndex.get(month) ?? 0;
    const [year, monthNumber, dayNumber] = cell.date.split('-').map(Number);
    const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
    const ringProgress = rows <= 1 ? 0 : ring / (rows - 1);
    const ringRadius =
      CONSTELLATION_MIN_ORBIT_RADIUS + (CONSTELLATION_MAX_ORBIT_RADIUS - CONSTELLATION_MIN_ORBIT_RADIUS) * ringProgress;
    const direction: 1 | -1 = ring % 2 === 0 ? 1 : -1;
    const intensity = terrain.max > 0 ? cell.count / terrain.max : 0;
    const [tiltX, tiltZ] = ORBIT_TILTS[ring % ORBIT_TILTS.length];
    const angle = direction * (((dayNumber - 1) / daysInMonth) * TAU + ring * 0.19);
    const angularSpeed =
      direction * (CONSTELLATION_BASE_ANGULAR_SPEED + intensity * CONSTELLATION_ACTIVITY_ANGULAR_SPEED);
    const energyLift = heightRatio(cell.count, terrain.max, scale) * 0.08;
    const [x, orbitalY, z] = constellationOrbitPoint(ringRadius, angle, 0, tiltX, tiltZ);
    const height = constellationHeightFor(cell.count, terrain.max, scale);
    return {
      ...cell,
      row: ring,
      column: dayNumber - 1,
      direction,
      rowCenter: 0,
      y: orbitalY + energyLift,
      orbitRadius: ringRadius,
      tiltX,
      tiltZ,
      angle,
      angularSpeed,
      x,
      z,
      height,
      radius:
        CONSTELLATION_NODE_MIN_RADIUS +
        (CONSTELLATION_NODE_MAX_RADIUS - CONSTELLATION_NODE_MIN_RADIUS) * Math.pow(intensity, 0.68),
      intensity,
    };
  });

  return {
    ...terrain,
    cells,
    rows,
    columns: 31,
    width: CONSTELLATION_MAX_ORBIT_RADIUS * 2 + 0.42,
    depth: CONSTELLATION_MAX_ORBIT_RADIUS * 2 + 0.42,
  };
}

export interface ConstellationScaleTick {
  count: number;
  height: number;
}

export function constellationScaleTicks(max: number, scale: HeightScale): ConstellationScaleTick[] {
  return scaleTicks(max, scale).map((tick) => ({
    count: tick.count,
    height: constellationHeightFor(tick.count, max, scale),
  }));
}
