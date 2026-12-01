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
export const CONSTELLATION_NODE_MIN_RADIUS = 0.012;
export const CONSTELLATION_NODE_MAX_RADIUS = 0.062;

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
  return CONSTELLATION_MIN_HEIGHT + (CONSTELLATION_MAX_HEIGHT - CONSTELLATION_MIN_HEIGHT) * heightRatio(count, max, scale);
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
    const centered = rows <= 1 ? 0 : (ring / (rows - 1)) * 2 - 1;
    const latitude = centered * 1.04;
    const y = Math.sin(latitude) * 1.18;
    const ringRadius = Math.max(0.54, Math.cos(latitude) * 1.52);
    const direction: 1 | -1 = ring % 2 === 0 ? 1 : -1;
    const angle = direction * (((dayNumber - 1) / daysInMonth) * Math.PI * 2 + ring * 0.19);
    const intensity = terrain.max > 0 ? cell.count / terrain.max : 0;
    const radialLift = heightRatio(cell.count, terrain.max, scale) * 0.34;
    const orbitRadius = ringRadius + radialLift;
    const tiltX = centered * 0.42 + direction * 0.11;
    const tiltZ = ((ring % 3) - 1) * 0.16;
    const [x, orbitalY, z] = constellationOrbitPoint(orbitRadius, angle, y, tiltX, tiltZ);
    const height = constellationHeightFor(cell.count, terrain.max, scale);
    return {
      ...cell,
      row: ring,
      column: dayNumber - 1,
      direction,
      rowCenter: y,
      y: orbitalY + heightRatio(cell.count, terrain.max, scale) * 0.08,
      orbitRadius,
      tiltX,
      tiltZ,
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
    width: 3.8,
    depth: 3.8,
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
