import { createRandom, type RandomSource } from '../core/rng';
import type { ActivityModel } from '../core/model';

/**
 * City layout v3 — "ciudad de distritos": a rectangular city organised exactly
 * like a nested calendar, matching how contribution data actually reads.
 *
 * - YEAR DISTRICTS: large rectangular zones arranged in reading order on a
 *   grid (2×2 for four years), separated by wide avenues.
 * - MONTH NEIGHBOURHOODS: inside each year, up to twelve rectangular blocks in
 *   reading order (4×3), separated by alleys. Empty positions in partial years
 *   stay as open ground.
 * - DAYS: inside each month block, buildings fill a 7×5 grid in serpentine
 *   (boustrophedon) order — row by row, alternating direction — so consecutive
 *   days are always neighbours. Rows face the street in front of them.
 * - THE ROUTE: one continuous snake that travels every street of every block,
 *   crosses the alleys and avenues, and never requires the camera to retrace
 *   the city. Local row reversals are the natural texture of any grid city.
 *
 * Pure: same (model, seed) → identical arrays, always.
 */

export const CITY_SEED = 'memelser-cosmos-city-v3-grid';
/** Horizontal spacing between day columns inside a month block. */
export const CITY_COL_SPACING = 2.1;
/** Vertical spacing between serpentine rows inside a month block. */
export const CITY_ROW_SPACING = 5.0;
/** Street centreline distance in front of a building row. */
export const CITY_STREET_OFFSET = 2.35;
export const CITY_STREET_HALF = 1.35;
export const CITY_MONTH_COLS = 7;
export const CITY_MONTH_ROWS = 5;
/** Month block pitch inside a year district (includes the alley). */
export const CITY_MONTH_PITCH_X = 20;
export const CITY_MONTH_PITCH_Z = 28.5;
/** Months per row inside a year district. */
export const CITY_YEAR_MONTH_COLS = 4;
/** Year district pitch (includes the avenue). */
export const CITY_YEAR_PITCH_X = 88;
export const CITY_YEAR_PITCH_Z = 94;
export const CITY_BASE_HEIGHT = 0.55;
export const CITY_FLOOR_HEIGHT = 0.58;
export const CITY_MAX_FLOORS = 14;
export const CITY_LANDMARKS = 8;
export const CITY_CONTRIBUTIONS_PER_WINDOW = 4;

export type CityVariant = 'flat' | 'tower' | 'wide' | 'stepped';

export interface CityBuilding {
  index: number;
  /** Month neighbourhood index. */
  block: number;
  column: number;
  row: number;
  x: number;
  y: number;
  z: number;
  /** Y rotation of the facade (rows face +Z, so currently always 0). */
  rotation: number;
  height: number;
  width: number;
  depth: number;
  floors: number;
  columns: number;
  litWindows: number;
  count: number;
  intensity: number;
  level: number;
  variant: CityVariant;
  landmark: boolean;
}

export interface CityWindow {
  building: number;
  x: number;
  y: number;
  z: number;
  rotation: number;
  birth: number;
  stagger: number;
  warmth: number;
}

export interface CityGate {
  index: number;
  key: string;
  x: number;
  y: number;
  z: number;
  /** Angle of the gate normal (perpendicular to travel) in the XZ plane. */
  angle: number;
  labelX: number;
  labelY: number;
  labelZ: number;
}

export interface CityMonthMark {
  index: number;
  key: string;
  x: number;
  y: number;
  z: number;
  progress: number;
}

/** One month neighbourhood: a rectangular block of the grid. */
export interface CityDistrict {
  index: number;
  key: string;
  year: number;
  start: number;
  end: number;
  count: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  centerX: number;
  centerZ: number;
  progressStart: number;
  progressEnd: number;
}

export interface CityLayout {
  buildings: CityBuilding[];
  windows: CityWindow[];
  gates: CityGate[];
  monthMarks: CityMonthMark[];
  districts: CityDistrict[];
  /** Per-day route polyline (x,y,z) — the snake the camera and ribbon follow. */
  streetPath: Float32Array;
  streetLength: number;
  lampPositions: Float32Array;
  lampCount: number;
  /** Empty month slots turned into small parks (x,z centres). */
  parkPositions: Float32Array;
  parkCount: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number; height: number };
  centerX: number;
  centerZ: number;
  seedNumber: number;
}

function variantFor(rng: RandomSource, litWindows: number): CityVariant {
  if (litWindows >= 18) return 'tower';
  const roll = rng.next();
  if (roll < 0.16) return 'stepped';
  if (roll < 0.34) return 'wide';
  return 'flat';
}

function dimensions(variant: CityVariant, rng: RandomSource): { width: number; depth: number } {
  switch (variant) {
    case 'tower':
      return { width: 0.78 + rng.next() * 0.14, depth: 0.78 + rng.next() * 0.14 };
    case 'wide':
      return { width: 1.3 + rng.next() * 0.28, depth: 0.88 + rng.next() * 0.12 };
    case 'stepped':
      return { width: 1.0 + rng.next() * 0.2, depth: 0.95 + rng.next() * 0.15 };
    default:
      return { width: 0.92 + rng.next() * 0.26, depth: 0.9 + rng.next() * 0.18 };
  }
}

export function cityWindowsFor(count: number): number {
  if (count <= 0) return 0;
  return Math.ceil(count / CITY_CONTRIBUTIONS_PER_WINDOW);
}

interface SnakeSlot {
  x: number;
  z: number;
  streetX: number;
  streetZ: number;
}

/** Serpentine slot for day `n` inside a month block, in local block space. */
export function citySnakeSlot(n: number): SnakeSlot {
  const row = Math.min(CITY_MONTH_ROWS - 1, Math.floor(n / CITY_MONTH_COLS));
  const indexInRow = n % CITY_MONTH_COLS;
  const column = row % 2 === 0 ? indexInRow : CITY_MONTH_COLS - 1 - indexInRow;
  const x = column * CITY_COL_SPACING;
  const z = row * CITY_ROW_SPACING;
  return { x, z, streetX: x, streetZ: z + CITY_STREET_OFFSET };
}

/** Rotation about +Y that maps local +Z onto the direction at `angle`. */
export function cityRotationForAngle(angle: number): number {
  return Math.PI / 2 - angle;
}

export function buildCityLayout(model: ActivityModel, seed: string | number = CITY_SEED): CityLayout {
  const site = createRandom(`${seed}-site`);
  const windowsRandom = createRandom(`${seed}-windows`);
  const seedNumber = createRandom(`${seed}-seed`).integer(0, 1 << 30);

  const buildings: CityBuilding[] = [];
  const windowList: CityWindow[] = [];
  const gates: CityGate[] = [];
  const monthMarks: CityMonthMark[] = [];
  const districts: CityDistrict[] = [];
  const parks: number[] = [];

  const landmarkSet = new Set<number>();
  if (model.length) {
    const ranked = model.days
      .map((day, index) => ({ index, count: day.count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, CITY_LANDMARKS);
    for (const entry of ranked) landmarkSet.add(entry.index);
  }

  // ---- Grid placement -------------------------------------------------------
  const yearCount = Math.max(1, model.years.length);
  const yearGridCols = Math.max(1, Math.ceil(Math.sqrt(yearCount)));
  // World offset of each year district's month-grid origin.
  const yearOrigin = (yearIndex: number): { x: number; z: number } => {
    // Serpentine district order: row 1 runs right-to-left so the route crosses
    // straight down into the next row of districts instead of jumping back.
    const row = Math.floor(yearIndex / yearGridCols);
    const colInRow = yearIndex % yearGridCols;
    const col = row % 2 === 0 ? colInRow : yearGridCols - 1 - colInRow;
    return { x: col * CITY_YEAR_PITCH_X, z: row * CITY_YEAR_PITCH_Z };
  };
  const monthOrigin = (yearIndex: number, monthInYear: number): { x: number; z: number } => {
    // Serpentine month order inside the year: block rows alternate direction,
    // so consecutive months sit next to each other at row ends.
    const origin = yearOrigin(yearIndex);
    const row = Math.floor(monthInYear / CITY_YEAR_MONTH_COLS);
    const colInRow = monthInYear % CITY_YEAR_MONTH_COLS;
    const col = row % 2 === 0 ? colInRow : CITY_YEAR_MONTH_COLS - 1 - colInRow;
    return { x: origin.x + col * CITY_MONTH_PITCH_X, z: origin.z + row * CITY_MONTH_PITCH_Z };
  };

  const last = Math.max(1, model.length - 1);
  const pathPoints: number[] = [];
  const yearOfMonth: number[] = [];
  for (const span of model.years) {
    for (const month of model.months) {
      if (month.start >= span.start && month.start <= span.end) yearOfMonth[model.months.indexOf(month)] = model.years.indexOf(span);
    }
  }

  for (let m = 0; m < model.months.length; m++) {
    const month = model.months[m];
    const yearIndex = yearOfMonth[m] ?? 0;
    const monthInYear = m - model.months.findIndex((candidate) => (yearOfMonth[model.months.indexOf(candidate)] ?? 0) === yearIndex);
    const origin = monthOrigin(yearIndex, monthInYear);
    const dayCount = month.end - month.start + 1;

    districts.push({
      index: m,
      key: month.key,
      year: month.year,
      start: month.start,
      end: month.end,
      count: month.count,
      minX: origin.x - 1.4,
      maxX: origin.x + (CITY_MONTH_COLS - 1) * CITY_COL_SPACING + 1.4,
      minZ: origin.z - 1.6,
      maxZ: origin.z + (CITY_MONTH_ROWS - 1) * CITY_ROW_SPACING + CITY_STREET_OFFSET + 2.4,
      centerX: origin.x + ((CITY_MONTH_COLS - 1) * CITY_COL_SPACING) / 2,
      centerZ: origin.z + ((CITY_MONTH_ROWS - 1) * CITY_ROW_SPACING) / 2,
      progressStart: month.start / last,
      progressEnd: month.end / last,
    });

    for (let d = 0; d < dayCount; d++) {
      const dayIndex = month.start + d;
      const day = model.days[dayIndex];
      const slot = citySnakeSlot(d);
      const bx = origin.x + slot.x + site.range(-0.05, 0.05);
      const bz = origin.z + slot.z + site.range(-0.04, 0.04);
      const litWindows = cityWindowsFor(day.count);
      const variant = variantFor(site, litWindows);
      const { width, depth } = dimensions(variant, site);
      const landmark = landmarkSet.has(dayIndex);
      const columns = Math.max(2, Math.ceil(litWindows / CITY_MAX_FLOORS), Math.min(4, Math.round(width * 4.2)));
      const floors = Math.max(1, Math.min(CITY_MAX_FLOORS, Math.ceil(Math.max(1, litWindows) / columns)));
      const height = CITY_BASE_HEIGHT + floors * CITY_FLOOR_HEIGHT;

      buildings.push({
        index: dayIndex,
        block: m,
        column: slot.x / CITY_COL_SPACING,
        row: Math.floor(d / CITY_MONTH_COLS),
        x: bx,
        y: 0,
        z: bz,
        rotation: 0,
        height,
        width,
        depth,
        floors,
        columns,
        litWindows,
        count: day.count,
        intensity: model.intensity[dayIndex],
        level: day.level,
        variant,
        landmark,
      });

      // Route point: the street in front of this row.
      pathPoints.push(origin.x + slot.streetX, 0, origin.z + slot.streetZ);

      // Windows on the street-facing facade (+Z).
      const capacity = floors * columns;
      const columnStep = (width * 0.78) / columns;
      const order: number[] = [];
      for (let cell = 0; cell < capacity; cell++) order.push(cell);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(windowsRandom.next() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      let litPlaced = 0;
      for (let slotIndex = 0; slotIndex < capacity; slotIndex++) {
        const cell = order[slotIndex];
        const f = Math.floor(cell / columns);
        const c = cell % columns;
        const lit = litPlaced < litWindows;
        if (lit) litPlaced++;
        windowList.push({
          building: dayIndex,
          x: bx + (c - (columns - 1) / 2) * columnStep,
          y: CITY_BASE_HEIGHT + f * CITY_FLOOR_HEIGHT + CITY_FLOOR_HEIGHT * 0.52,
          z: bz + depth / 2 + 0.025,
          rotation: 0,
          birth: dayIndex,
          stagger: lit ? windowsRandom.next() * 0.45 : 0,
          warmth: lit ? 0.45 + windowsRandom.next() * 0.55 : 0,
        });
      }
    }

    // Empty slots in the block become tiny parks.
    for (let n = dayCount; n < CITY_MONTH_COLS * CITY_MONTH_ROWS; n++) {
      const slot = citySnakeSlot(n);
      parks.push(origin.x + slot.x, origin.z + slot.z);
    }

    monthMarks.push({
      index: month.start,
      key: month.key,
      x: pathPoints[month.start * 3] ?? origin.x,
      y: 0,
      z: pathPoints[month.start * 3 + 2] ?? origin.z,
      progress: month.start / last,
    });
  }

  // ---- Centre the whole grid at the origin -----------------------------------
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const expand = (x: number, z: number): void => {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  };
  for (const district of districts) {
    expand(district.minX, district.minZ);
    expand(district.maxX, district.maxZ);
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    maxX = 1;
    minZ = 0;
    maxZ = 1;
  }
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const recenter = (x: number, z: number): [number, number] => [x - centerX, z - centerZ];
  for (const building of buildings) [building.x, building.z] = recenter(building.x, building.z);
  for (const cityWindow of windowList) [cityWindow.x, cityWindow.z] = recenter(cityWindow.x, cityWindow.z);
  for (const district of districts) {
    [district.minX, district.minZ] = recenter(district.minX, district.minZ);
    [district.maxX, district.maxZ] = recenter(district.maxX, district.maxZ);
    [district.centerX, district.centerZ] = recenter(district.centerX, district.centerZ);
  }
  for (let i = 0; i < pathPoints.length; i += 3) {
    pathPoints[i] -= centerX;
    pathPoints[i + 2] -= centerZ;
  }
  for (let i = 0; i < parks.length; i += 2) {
    parks[i] -= centerX;
    parks[i + 1] -= centerZ;
  }
  for (const mark of monthMarks) [mark.x, mark.z] = recenter(mark.x, mark.z);

  const streetPath = new Float32Array(pathPoints);
  let streetLength = 0;
  for (let i = 3; i < streetPath.length; i += 3) {
    streetLength += Math.hypot(streetPath[i] - streetPath[i - 3], streetPath[i + 2] - streetPath[i - 1]);
  }

  // ---- Year gates where the route crosses into a new year ---------------------
  for (let y = 1; y < model.years.length; y++) {
    const span = model.years[y];
    const first = span.start;
    if (first <= 0 || first >= model.length) continue;
    const ax = streetPath[(first - 1) * 3];
    const az = streetPath[(first - 1) * 3 + 2];
    const bx = streetPath[first * 3];
    const bz = streetPath[first * 3 + 2];
    const dx = bx - ax;
    const dz = bz - az;
    const lengthDir = Math.hypot(dx, dz) || 1;
    // Normal of the crossing direction: the gate spans perpendicular to travel.
    const angle = Math.atan2(dx / lengthDir, dz / lengthDir);
    const gx = (ax + bx) / 2;
    const gz = (az + bz) / 2;
    gates.push({
      index: first,
      key: span.key,
      x: gx,
      y: 0,
      z: gz,
      angle,
      labelX: gx,
      labelY: 4.9,
      labelZ: gz,
    });
  }
  // First year gate at the very start of the route.
  if (model.years.length && model.length) {
    const span = model.years[0];
    gates.unshift({
      index: span.start,
      key: span.key,
      x: streetPath[0],
      y: 0,
      z: streetPath[2],
      angle: 0,
      labelX: streetPath[0],
      labelY: 4.9,
      labelZ: streetPath[2],
    });
  }

  // ---- Street lamps along the snake -------------------------------------------
  const lampEvery = 8;
  const lampPairs = buildings.length ? Math.floor((buildings.length - 1) / lampEvery) + 1 : 0;
  const lampCount = lampPairs; // one per segment, alternating sides
  const lampPositions = new Float32Array(Math.max(1, lampCount) * 3);
  for (let i = 0; i < lampPairs; i++) {
    const day = Math.min(buildings.length - 1, i * lampEvery + 3);
    const x = streetPath[day * 3];
    const z = streetPath[day * 3 + 2];
    const side = i % 2 === 0 ? 1 : -1;
    lampPositions[i * 3] = x;
    lampPositions[i * 3 + 1] = 0;
    lampPositions[i * 3 + 2] = z + side * (CITY_STREET_HALF + 0.3);
  }

  let maxHeight = 0;
  for (const building of buildings) maxHeight = Math.max(maxHeight, building.height);
  const halfW = Math.max(1, (maxX - minX) / 2);
  const halfD = Math.max(1, (maxZ - minZ) / 2);

  return {
    buildings,
    windows: windowList,
    gates,
    monthMarks,
    districts,
    streetPath,
    streetLength,
    lampPositions,
    lampCount,
    parkPositions: new Float32Array(parks),
    parkCount: parks.length / 2,
    bounds: { minX: -halfW, maxX: halfW, minZ: -halfD, maxZ: halfD, height: maxHeight },
    centerX: 0,
    centerZ: 0,
    seedNumber,
  };
}

function pathPoint(layout: CityLayout, day: number, out: { x: number; y: number; z: number }): void {
  const count = layout.streetPath.length / 3;
  const clamped = Math.max(0, Math.min(count - 1, Math.round(day)));
  out.x = layout.streetPath[clamped * 3];
  out.y = 0;
  out.z = layout.streetPath[clamped * 3 + 2];
}

/** Interpolated position of the cursor riding the snake route. */
export function cityPositionAt(layout: CityLayout, position: number, out: { x: number; y: number; z: number }): void {
  const count = layout.streetPath.length / 3;
  if (!count) {
    out.x = 0;
    out.y = 0;
    out.z = 0;
    return;
  }
  const lastIndex = count - 1;
  const clamped = Math.max(0, Math.min(lastIndex, position));
  const index = Math.min(lastIndex, Math.floor(clamped));
  const next = Math.min(lastIndex, index + 1);
  const fraction = index < lastIndex ? clamped - index : 0;
  const a = index * 3;
  const b = next * 3;
  out.x = layout.streetPath[a] + (layout.streetPath[b] - layout.streetPath[a]) * fraction;
  out.z = layout.streetPath[a + 2] + (layout.streetPath[b + 2] - layout.streetPath[a + 2]) * fraction;
  out.y = 1.55;
}

export interface CityCameraAnchor {
  eyeX: number;
  eyeY: number;
  eyeZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
}

const tangentPointA = { x: 0, y: 0, z: 0 };
const tangentPointB = { x: 0, y: 0, z: 0 };

/**
 * Follow-camera anchor: a drone trailing behind the cursor along the snake,
 * looking forward down the route. The rig's damping smooths the 90° street
 * turns into continuous curved motion.
 */
export function cityCameraAnchorAt(layout: CityLayout, position: number, out: CityCameraAnchor): void {
  const count = layout.streetPath.length / 3;
  if (!count) {
    out.eyeX = 0;
    out.eyeY = 10;
    out.eyeZ = 20;
    out.lookX = 0;
    out.lookY = 1;
    out.lookZ = 0;
    return;
  }
  pathPoint(layout, Math.max(0, position - 2.5), tangentPointA);
  pathPoint(layout, Math.min(count - 1, position + 2.5), tangentPointB);
  let tx = tangentPointB.x - tangentPointA.x;
  let tz = tangentPointB.z - tangentPointA.z;
  const length = Math.hypot(tx, tz);
  if (length < 1e-5) {
    tx = 1;
    tz = 0;
  } else {
    tx /= length;
    tz /= length;
  }
  pathPoint(layout, position, tangentPointA);
  out.eyeX = tangentPointA.x - tx * 7.2;
  out.eyeY = 4.9;
  out.eyeZ = tangentPointA.z - tz * 7.2;
  out.lookX = tangentPointA.x + tx * 8.4;
  out.lookY = 2.0;
  out.lookZ = tangentPointA.z + tz * 8.4;
}
