import { describe, expect, it } from 'vitest';
import { periodDays } from '../src/core/activityRange';
import { buildActivityModel } from '../src/contributions/core/model';
import {
  buildCityLayout,
  cityCameraAnchorAt,
  cityPositionAt,
  citySnakeSlot,
  cityWindowsFor,
  CITY_BASE_HEIGHT,
  CITY_CONTRIBUTIONS_PER_WINDOW,
  CITY_FLOOR_HEIGHT,
  CITY_LANDMARKS,
  CITY_MAX_FLOORS,
  CITY_MONTH_COLS,
  CITY_STREET_OFFSET,
  type CityCameraAnchor,
} from '../src/contributions/procedural/city';
import data from '../public/github-data.json';
import type { GithubData } from '../src/types';

const github = data as unknown as GithubData;
const model = buildActivityModel(github.history);
const layout = buildCityLayout(model);
const point = { x: 0, y: 0, z: 0 };
const anchor: CityCameraAnchor = { eyeX: 0, eyeY: 0, eyeZ: 0, lookX: 0, lookY: 0, lookZ: 0 };

describe('cityWindowsFor', () => {
  it('maps contributions to lit windows', () => {
    expect(cityWindowsFor(0)).toBe(0);
    expect(cityWindowsFor(1)).toBe(1);
    expect(cityWindowsFor(123)).toBe(31);
  });
});

describe('citySnakeSlot', () => {
  it('fills rows in serpentine order so consecutive days are neighbours', () => {
    const first = citySnakeSlot(0);
    expect(first.x).toBe(0);
    // End of row 0 and start of row 1 share the same column: continuous snake.
    const endRow0 = citySnakeSlot(CITY_MONTH_COLS - 1);
    const startRow1 = citySnakeSlot(CITY_MONTH_COLS);
    expect(startRow1.x).toBeCloseTo(endRow0.x, 6);
    expect(startRow1.z).toBeGreaterThan(endRow0.z);
    // Row 1 runs in the opposite direction.
    const row1second = citySnakeSlot(CITY_MONTH_COLS + 1);
    expect(row1second.x).toBeLessThan(startRow1.x);
  });
});

describe('buildCityLayout (grid city)', () => {
  it('builds one building per day, in day order', () => {
    expect(layout.buildings.length).toBe(model.length);
    for (let i = 0; i < layout.buildings.length; i++) expect(layout.buildings[i].index).toBe(i);
  });

  it('sizes every building from its contributions', () => {
    for (const building of layout.buildings) {
      expect(building.litWindows).toBe(cityWindowsFor(building.count));
      expect(building.floors).toBeGreaterThanOrEqual(1);
      expect(building.floors).toBeLessThanOrEqual(CITY_MAX_FLOORS);
      expect(building.height).toBeCloseTo(CITY_BASE_HEIGHT + building.floors * CITY_FLOOR_HEIGHT, 6);
    }
  });

  it('arranges rectangular month districts with buildings inside their block', () => {
    expect(layout.districts.length).toBe(model.months.length);
    for (const district of layout.districts) {
      expect(district.maxX).toBeGreaterThan(district.minX);
      expect(district.maxZ).toBeGreaterThan(district.minZ);
      for (let i = district.start; i <= district.end; i++) {
        const building = layout.buildings[i];
        expect(building.block).toBe(district.index);
        expect(building.x).toBeGreaterThanOrEqual(district.minX - 0.6);
        expect(building.x).toBeLessThanOrEqual(district.maxX + 0.6);
        expect(building.z).toBeGreaterThanOrEqual(district.minZ - 0.6);
        expect(building.z).toBeLessThanOrEqual(district.maxZ + 0.6);
      }
    }
  });

  it('keeps consecutive days spatially close inside each month (no backwards jumps)', () => {
    for (const district of layout.districts) {
      for (let i = district.start; i < district.end; i++) {
        const a = layout.buildings[i];
        const b = layout.buildings[i + 1];
        const gap = Math.hypot(b.x - a.x, b.z - a.z);
        expect(gap).toBeLessThan(CITY_STREET_OFFSET * 3.2);
      }
    }
  });

  it('places windows on the street-facing facade', () => {
    const litPerBuilding = new Map<number, number>();
    for (const window of layout.windows) {
      const building = layout.buildings[window.building];
      if (window.warmth > 0) litPerBuilding.set(window.building, (litPerBuilding.get(window.building) ?? 0) + 1);
      expect(window.z).toBeGreaterThan(building.z);
      expect(window.y).toBeGreaterThan(0);
      expect(window.y).toBeLessThan(building.height);
    }
    for (const building of layout.buildings) expect(litPerBuilding.get(building.index) ?? 0).toBe(building.litWindows);
  });

  it('marks the top days as landmarks', () => {
    const landmarks = layout.buildings.filter((building) => building.landmark);
    expect(landmarks.length).toBe(CITY_LANDMARKS);
    const ranked = [...model.days].sort((a, b) => b.count - a.count).slice(0, CITY_LANDMARKS);
    expect(landmarks.map((building) => building.count).sort((a, b) => b - a)).toEqual(ranked.map((day) => day.count));
  });

  it('lays a continuous open snake route with one point per day', () => {
    const samples = layout.streetPath.length / 3;
    expect(samples).toBe(model.length);
    // The snake never closes on itself: start and end are far apart in time, not joined.
    expect(layout.streetLength).toBeGreaterThan(500);
    for (let i = 0; i < layout.gates.length; i++) {
      expect(Number.isFinite(layout.gates[i].x)).toBe(true);
      expect(layout.gates[i].labelY).toBeGreaterThan(3);
    }
    expect(layout.gates.map((gate) => gate.key)).toEqual(model.years.map((span) => span.key));
  });

  it('moves the cursor along the route without teleporting', () => {
    cityPositionAt(layout, 0, point);
    let prevX = point.x;
    let prevZ = point.z;
    for (let position = 1; position < Math.min(300, model.length); position += 1) {
      cityPositionAt(layout, position, point);
      // Short hops inside blocks; up to ~32 at designed avenue crossings between block rows.
      expect(Math.hypot(point.x - prevX, point.z - prevZ)).toBeLessThan(34);
      prevX = point.x;
      prevZ = point.z;
    }
    expect(point.y).toBeCloseTo(1.55, 5);
  });

  it('trails the cursor with the follow camera looking forward', () => {
    for (const position of [0, 200, 700, 1300]) {
      cityCameraAnchorAt(layout, position, anchor);
      expect(anchor.eyeY).toBeGreaterThan(2);
      const travel = Math.hypot(anchor.lookX - anchor.eyeX, anchor.lookZ - anchor.eyeZ);
      expect(travel).toBeGreaterThan(8);
    }
  });

  it('turns empty month slots into parks', () => {
    expect(layout.parkCount).toBeGreaterThan(0);
    expect(layout.parkPositions.length).toBe(layout.parkCount * 2);
  });

  it('is deterministic for the same seed', () => {
    const again = buildCityLayout(model);
    expect(again.buildings).toEqual(layout.buildings);
    expect(again.windows).toEqual(layout.windows);
    const other = buildCityLayout(model, 'other-city');
    expect(other.buildings.slice(0, 40).map((building) => building.width)).not.toEqual(
      layout.buildings.slice(0, 40).map((building) => building.width),
    );
  });

  it('works for the recent window and empty input', () => {
    const recent = buildActivityModel(periodDays(github, 'recent'));
    const recentLayout = buildCityLayout(recent);
    expect(recentLayout.buildings.length).toBe(365);
    expect(recentLayout.districts.length).toBe(recent.months.length);
    const empty = buildCityLayout(buildActivityModel([]));
    expect(empty.buildings.length).toBe(0);
    cityPositionAt(empty, 3, point);
    expect(point).toEqual({ x: 0, y: 0, z: 0 });
    cityCameraAnchorAt(empty, 3, anchor);
    expect(Number.isFinite(anchor.eyeZ)).toBe(true);
  });
});
