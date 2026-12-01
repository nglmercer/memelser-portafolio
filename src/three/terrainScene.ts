import type * as THREE from 'three';
import type { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import type { Ref } from 'vue';
import type { ActivityDay } from '../core/activityRange';
import {
  buildTerrain,
  cellPosition,
  CELL_SPACING,
  MAX_HEIGHT,
  MIN_HEIGHT,
  monthMarks,
  moveSelection,
  scaleTicks,
  type HeightScale,
  type Terrain,
  type TerrainCell,
} from './terrainModel';

export type TerrainView = 'iso' | 'top' | 'side';

export interface TerrainSceneOptions {
  scale: Readonly<Ref<HeightScale>>;
  view: Ref<TerrainView>;
  locale: Readonly<Ref<string>>;
  axisLabel: Readonly<Ref<string>>;
}

export interface TerrainSceneDeps {
  canvasRef: Ref<HTMLCanvasElement | null>;
  hostRef: Ref<HTMLElement | null>;
  days: Readonly<Ref<ActivityDay[]>>;
  options: TerrainSceneOptions;
  paused: Ref<boolean>;
  failed: Ref<boolean>;
  selected: Ref<TerrainCell | null>;
  tooltip: Ref<{ x: number; y: number } | null>;
}

const CAPACITY = 371;
const DEFAULT_ROTATION_X = 0.35;
const DEFAULT_ROTATION_Y = -0.55;
const GRID_SCALE = 0.78;
const FIT_WEEKS = 53;
const FIT_MARGIN = 0.84;
const MIN_ZOOM = 0.8;
const MAX_ZOOM = 1.6;
const CLOSE_LABEL_ZOOM = 0.82;
const CAP_THICKNESS = 0.014;
const VIEW_ROTATIONS: Record<TerrainView, { x: number; y: number }> = {
  iso: { x: DEFAULT_ROTATION_X, y: DEFAULT_ROTATION_Y },
  top: { x: Math.atan2(10, 5.5), y: 0 },
  // Align the weekday depth axis with the camera ray. The x axis (weeks) stays
  // horizontal while the seven rows overlap into one readable skyline profile.
  side: { x: -Math.atan2(5.5, 10), y: 0 },
};

type SceneLabelKind = 'month' | 'scale' | 'weekday';

interface SceneLabel {
  object: CSS2DObject;
  kind: SceneLabelKind;
  monthIndex: number;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export class TerrainSceneController {
  private readonly canvasRef: Ref<HTMLCanvasElement | null>;
  private readonly hostRef: Ref<HTMLElement | null>;
  private readonly days: Readonly<Ref<ActivityDay[]>>;
  private readonly options: TerrainSceneOptions;
  private readonly paused: Ref<boolean>;
  private readonly failed: Ref<boolean>;
  private readonly selected: Ref<TerrainCell | null>;
  private readonly tooltip: Ref<{ x: number; y: number } | null>;
  private readonly reduced: MediaQueryList | null;

  private threeModule: typeof import('three') | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private labelRenderer: CSS2DRenderer | null = null;
  private labelObjectCtor: typeof CSS2DObject | null = null;
  private sceneRef: THREE.Scene | null = null;
  private cameraRef: THREE.PerspectiveCamera | null = null;
  private terrainGroup: THREE.Group | null = null;
  private mesh: THREE.InstancedMesh | null = null;
  private capMesh: THREE.InstancedMesh | null = null;
  private plate: THREE.Mesh | null = null;
  private dummy: THREE.Object3D | null = null;
  private raycaster: THREE.Raycaster | null = null;
  private pointerNdc: THREE.Vector2 | null = null;
  private scratchVector: THREE.Vector3 | null = null;
  private marker: THREE.Line | null = null;
  private frame = 0;
  private visible = true;
  private drag: { x: number; y: number; startX: number; startY: number; pointerType: string } | null = null;
  private cleanup: (() => void) | null = null;
  private disposed = false;
  private initialized = false;
  private terrain: Terrain = { cells: [], weeks: 0, max: 0, total: 0 };
  private selectedIndex = -1;
  private pinnedSelection = false;
  private baseRotationX = DEFAULT_ROTATION_X;
  private baseRotationY = DEFAULT_ROTATION_Y;
  private heights = new Float32Array(CAPACITY);
  private targetHeights = new Float32Array(CAPACITY);
  private startHeights = new Float32Array(CAPACITY);
  private animationStart = 0;
  private animating = false;
  private replaying = false;
  private replayStart = 0;
  private introPlayed = false;
  private baseColors: THREE.Color[] = [];
  private lineColor: THREE.Color | null = null;
  private accentColor: THREE.Color | null = null;
  private textColor: THREE.Color | null = null;
  private surfaceColor: THREE.Color | null = null;
  private fitCenter: THREE.Vector3 | null = null;
  private fitDirection: THREE.Vector3 | null = null;
  private fitCorners: THREE.Vector3[] = [];
  private fitRotationX = DEFAULT_ROTATION_X;
  private fitRotationY = DEFAULT_ROTATION_Y;
  private fittedDistance = 12;
  private cameraDistance = 12;
  private zoomFactor = 1;
  private hostWidth = 1;
  private hostHeight = 1;
  private viewTween: {
    start: number;
    duration: number;
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    fromDistance: number;
    toDistance: number;
  } | null = null;
  private zoomTween: { start: number; duration: number; from: number; to: number } | null = null;
  private labelObjects: SceneLabel[] = [];
  private axisObjects: THREE.Object3D[] = [];
  private axisMaterials: THREE.LineBasicMaterial[] = [];
  private disposables: { dispose: () => void }[] = [];

  constructor(deps: TerrainSceneDeps) {
    this.canvasRef = deps.canvasRef;
    this.hostRef = deps.hostRef;
    this.days = deps.days;
    this.options = deps.options;
    this.paused = deps.paused;
    this.failed = deps.failed;
    this.selected = deps.selected;
    this.tooltip = deps.tooltip;
    this.reduced = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    this.paused.value = this.reduced?.matches ?? false;
  }

  private draw(): void {
    if (this.renderer && this.sceneRef && this.cameraRef) {
      this.renderer.render(this.sceneRef, this.cameraRef);
      this.labelRenderer?.render(this.sceneRef, this.cameraRef);
    }
  }

  private plateWidth(): number {
    return Math.max(this.terrain.weeks * CELL_SPACING + 0.18, 7 * CELL_SPACING + 0.18);
  }

  private plateDepth(): number {
    return 7 * CELL_SPACING + 0.18;
  }

  private updatePlate(): void {
    if (!this.plate) return;
    this.plate.scale.set(this.plateWidth(), 0.035, this.plateDepth());
  }

  private updateMarker(): void {
    if (!this.marker || !this.threeModule) return;
    const attribute = this.marker.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (!attribute) return;
    if (this.selectedIndex < 0 || !this.terrain.cells[this.selectedIndex]) {
      this.marker.visible = false;
      attribute.needsUpdate = true;
      return;
    }
    const cell = this.terrain.cells[this.selectedIndex];
    const [x, z] = cellPosition(cell, this.terrain.weeks);
    const top = (this.heights[this.selectedIndex] ?? cell.height) + 0.34;
    attribute.setXYZ(0, x, 0, z);
    attribute.setXYZ(1, x, top, z);
    attribute.needsUpdate = true;
    this.marker.visible = true;
  }

  private updateTooltip(): void {
    const host = this.hostRef.value;
    if (
      !host ||
      !this.cameraRef ||
      !this.terrainGroup ||
      this.selectedIndex < 0 ||
      !this.terrain.cells[this.selectedIndex]
    ) {
      this.tooltip.value = null;
      return;
    }
    const cell = this.terrain.cells[this.selectedIndex];
    const [x, z] = cellPosition(cell, this.terrain.weeks);
    if (!this.scratchVector) return;
    this.scratchVector.set(x, this.heights[this.selectedIndex] ?? cell.height, z);
    this.terrainGroup.localToWorld(this.scratchVector);
    this.scratchVector.project(this.cameraRef);
    this.tooltip.value = {
      x: ((this.scratchVector.x + 1) / 2) * host.clientWidth,
      y: ((1 - this.scratchVector.y) / 2) * host.clientHeight,
    };
  }

  private updateInstances(): void {
    if (!this.mesh || !this.dummy) return;
    const count = Math.min(this.terrain.cells.length, CAPACITY);
    this.mesh.count = count;
    if (this.capMesh) this.capMesh.count = count;
    for (let i = 0; i < count; i++) {
      const cell = this.terrain.cells[i];
      const [x, z] = cellPosition(cell, this.terrain.weeks);
      const height = Math.max(0.001, this.heights[i] ?? cell.height);
      this.dummy.position.set(x, 0, z);
      this.dummy.scale.set(1, height, 1);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      if (this.capMesh) {
        this.dummy.position.set(x, height + CAP_THICKNESS / 2, z);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.capMesh.setMatrixAt(i, this.dummy.matrix);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.capMesh) this.capMesh.instanceMatrix.needsUpdate = true;
    this.updatePlate();
    this.updateMarker();
    this.updateTooltip();
  }

  private applyColors(): void {
    if (!this.mesh || !this.lineColor || !this.accentColor || !this.textColor || !this.surfaceColor) return;
    const styles = getComputedStyle(document.documentElement);
    this.lineColor.set(styles.getPropertyValue('--line').trim() || '#30332b');
    this.accentColor.set(styles.getPropertyValue('--accent').trim() || '#d0ff71');
    this.textColor.set(styles.getPropertyValue('--text').trim() || '#f3f4ec');
    this.surfaceColor.set(styles.getPropertyValue('--surface').trim() || '#171916');
    const line = this.lineColor;
    const accent = this.accentColor;
    const surface = this.surfaceColor;
    const text = this.textColor;
    this.baseColors = this.terrain.cells.map((_, i) => {
      const ratio = Math.max(
        0,
        Math.min(1, ((this.targetHeights[i] ?? MIN_HEIGHT) - MIN_HEIGHT) / (MAX_HEIGHT - MIN_HEIGHT)),
      );
      return line.clone().lerp(accent, ratio);
    });
    for (let i = 0; i < Math.min(this.terrain.cells.length, CAPACITY); i++) {
      const color = this.baseColors[i].clone();
      const capColor = this.baseColors[i].clone().lerp(text, 0.18);
      if (this.selectedIndex >= 0) {
        if (i === this.selectedIndex) {
          color.lerp(text, 0.62);
          capColor.lerp(text, 0.62);
        } else {
          color.lerp(surface, 0.45);
          capColor.lerp(surface, 0.45);
        }
      }
      this.mesh.setColorAt(i, color);
      this.capMesh?.setColorAt(i, capColor);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    if (this.capMesh?.instanceColor) this.capMesh.instanceColor.needsUpdate = true;
    if (this.plate) {
      const material = this.plate.material as THREE.MeshStandardMaterial;
      material.color.set(styles.getPropertyValue('--surface').trim() || '#171916');
    }
    for (const material of this.axisMaterials) {
      material.color.set(styles.getPropertyValue('--line').trim() || '#30332b');
    }
    if (this.marker)
      (this.marker.material as THREE.LineBasicMaterial).color.set(
        styles.getPropertyValue('--text').trim() || '#f3f4ec',
      );
  }

  private clearAxes(): void {
    if (this.terrainGroup) for (const object of this.axisObjects) this.terrainGroup.remove(object);
    for (const object of this.axisObjects) {
      object.traverse((child) => {
        const line = child as THREE.Line;
        line.geometry?.dispose();
        const material = line.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(material)) for (const item of material) item.dispose();
        else material?.dispose();
      });
    }
    this.axisObjects = [];
    this.axisMaterials = [];
    if (this.terrainGroup) for (const label of this.labelObjects) this.terrainGroup.remove(label.object);
    for (const label of this.labelObjects) label.object.element.remove();
    this.labelObjects = [];
  }

  private addAxisLine(points: THREE.Vector3[], opacity: number): void {
    if (!this.threeModule || !this.terrainGroup) return;
    const geometry = new this.threeModule.BufferGeometry().setFromPoints(points);
    const material = new this.threeModule.LineBasicMaterial({ transparent: true, opacity });
    const line = new this.threeModule.Line(geometry, material);
    this.terrainGroup.add(line);
    this.axisObjects.push(line);
    this.axisMaterials.push(material);
  }

  private addAxisSegments(points: THREE.Vector3[], opacity: number): void {
    if (!this.threeModule || !this.terrainGroup) return;
    const geometry = new this.threeModule.BufferGeometry().setFromPoints(points);
    const material = new this.threeModule.LineBasicMaterial({ transparent: true, opacity });
    const line = new this.threeModule.LineSegments(geometry, material);
    this.terrainGroup.add(line);
    this.axisObjects.push(line);
    this.axisMaterials.push(material);
  }

  private addLabel(
    text: string,
    x: number,
    y: number,
    z: number,
    className: string,
    kind: SceneLabelKind,
    monthIndex = -1,
    centerX = 0.5,
  ): void {
    if (!this.labelObjectCtor || !this.terrainGroup) return;
    const element = document.createElement('div');
    element.className = className;
    element.textContent = text;
    const label = new this.labelObjectCtor(element);
    label.position.set(x, y, z);
    label.center.set(centerX, 0.5);
    this.terrainGroup.add(label);
    this.labelObjects.push({ object: label, kind, monthIndex });
  }

  private updateAdaptiveLabels(): void {
    const host = this.hostRef.value;
    if (!host || !this.cameraRef || !this.terrainGroup || !this.scratchVector) return;
    const fadeCloseLabels = this.zoomFactor <= CLOSE_LABEL_ZOOM;
    const monthLabels: { label: SceneLabel; center: number; left: number; right: number }[] = [];

    this.terrainGroup.updateMatrixWorld(true);
    for (const label of this.labelObjects) {
      const element = label.object.element;
      if (label.kind === 'scale' || label.kind === 'weekday') {
        element.style.opacity = fadeCloseLabels ? '0' : '';
      }
      if (label.kind !== 'month') continue;
      label.object.getWorldPosition(this.scratchVector);
      this.scratchVector.project(this.cameraRef);
      const center = ((this.scratchVector.x + 1) / 2) * host.clientWidth;
      const width = element.getBoundingClientRect().width || element.offsetWidth || 34;
      monthLabels.push({
        label,
        center,
        left: center - width / 2,
        right: center + width / 2,
      });
    }

    if (!monthLabels.length) return;
    const gap = host.clientWidth < 500 ? 44 : 34;
    const firstIndex = Math.min(...monthLabels.map((item) => item.label.monthIndex));
    const lastIndex = Math.max(...monthLabels.map((item) => item.label.monthIndex));
    const sideView = this.options.view.value === 'side';
    const forcedFirst = monthLabels.find((item) => item.label.monthIndex === firstIndex) ?? monthLabels[0];
    const forcedLast = monthLabels.find((item) => item.label.monthIndex === lastIndex) ?? monthLabels.at(-1);
    const overlaps = (a: (typeof monthLabels)[number], b: (typeof monthLabels)[number]): boolean =>
      a.left < b.right + gap && b.left < a.right + gap;
    let lastKept = forcedFirst;

    for (const item of monthLabels) {
      const mandatory = item === forcedFirst || item === forcedLast;
      let visible = true;
      if (!sideView && !mandatory && lastKept && forcedLast) {
        visible = !overlaps(item, lastKept) && !overlaps(item, forcedLast);
      }
      item.label.object.element.style.visibility = visible ? '' : 'hidden';
      if (visible && item !== forcedLast) lastKept = item;
    }
  }

  private rebuildAxes(): void {
    if (!this.threeModule || !this.initialized) return;
    this.clearAxes();
    const halfX = this.plateWidth() / 2;
    const halfZ = this.plateDepth() / 2;
    const axisX = -halfX - 0.14;
    const backZ = -halfZ;
    const ticks = scaleTicks(this.terrain.max, this.options.scale.value);
    const numberFormat = new Intl.NumberFormat(String(this.options.locale.value));
    const sideView = this.options.view.value === 'side';

    if (this.options.view.value === 'iso') {
      this.addAxisLine(
        [new this.threeModule.Vector3(axisX, 0, backZ), new this.threeModule.Vector3(axisX, MAX_HEIGHT, backZ)],
        0.55,
      );
      const tickLines: THREE.Vector3[] = [];
      const guides: THREE.Vector3[] = [];
      const showTickLabel = ticks.map(() => false);
      const minimumLabelGap = this.hostWidth < 500 ? 0.72 : 0.5;
      let lastShownTick = -1;
      for (const [index, tick] of ticks.entries()) {
        const isLast = index === ticks.length - 1;
        const farEnough = lastShownTick < 0 || tick.height - ticks[lastShownTick].height > minimumLabelGap;
        if (tick.count === 0 || farEnough || isLast) {
          if (isLast && !farEnough && lastShownTick >= 0 && ticks[lastShownTick].count !== 0)
            showTickLabel[lastShownTick] = false;
          showTickLabel[index] = true;
          lastShownTick = index;
        }
      }
      for (const [tickIndex, tick] of ticks.entries()) {
        tickLines.push(
          new this.threeModule.Vector3(axisX - 0.055, tick.height, backZ),
          new this.threeModule.Vector3(axisX + 0.055, tick.height, backZ),
        );
        guides.push(
          new this.threeModule.Vector3(-halfX, tick.height, backZ),
          new this.threeModule.Vector3(halfX, tick.height, backZ),
        );
        if (showTickLabel[tickIndex]) {
          this.addLabel(
            numberFormat.format(tick.count),
            axisX - 0.18,
            tick.height,
            backZ,
            'terrain-axis-label terrain-axis-tick',
            'scale',
          );
        }
      }
      this.addAxisSegments(tickLines, 0.65);
      this.addAxisSegments(guides, 0.2);
      this.addLabel(
        this.options.axisLabel.value,
        axisX - 0.55,
        MAX_HEIGHT + 0.25,
        backZ,
        'terrain-axis-label terrain-axis-title',
        'scale',
      );
    }

    const monthFormatter = new Intl.DateTimeFormat(String(this.options.locale.value), {
      month: 'short',
      timeZone: 'UTC',
    });
    const marks = monthMarks(this.terrain);
    const gridLines: THREE.Vector3[] = [];
    for (const [index, mark] of marks.entries()) {
      if (sideView && index !== 0 && index !== marks.length - 1) continue;
      const x = (mark.week - (this.terrain.weeks - 1) / 2) * CELL_SPACING;
      const label = monthFormatter.format(new Date(mark.month + '-01T12:00:00Z'));
      if (sideView) {
        // In profile, z is the viewing depth. Put the endpoint months slightly
        // below the base instead so they form a stable baseline rather than a
        // vertical stack of edge-on labels.
        const inset = index === 0 ? 0.28 : -0.28;
        this.addLabel(
          label,
          x + inset,
          -0.1,
          0,
          'terrain-axis-label terrain-month-label terrain-month-label-side',
          'month',
          index,
        );
      } else {
        this.addLabel(label, x, 0.03, halfZ + 0.18, 'terrain-axis-label terrain-month-label', 'month', index);
      }
      if (!sideView && index > 0) {
        const boundary = x - CELL_SPACING / 2;
        gridLines.push(
          new this.threeModule.Vector3(boundary, 0.006, -halfZ),
          new this.threeModule.Vector3(boundary, 0.006, halfZ),
        );
      }
    }
    if (!sideView) this.addAxisSegments(gridLines, 0.22);

    if (this.options.view.value === 'top') {
      const weekdayFormatter = new Intl.DateTimeFormat(String(this.options.locale.value), {
        weekday: 'narrow',
        timeZone: 'UTC',
      });
      for (const weekday of [1, 3, 5]) {
        const label = weekdayFormatter.format(new Date(Date.UTC(2024, 0, weekday, 12)));
        this.addLabel(
          label,
          -halfX - 0.14,
          0.03,
          (weekday - 3) * CELL_SPACING,
          'terrain-axis-label terrain-weekday-label',
          'weekday',
          -1,
          1,
        );
      }
    }
    this.applyColors();
    this.draw();
    this.updateAdaptiveLabels();
  }

  private setSelected(index: number, pinned: boolean): void {
    this.selectedIndex = index >= 0 && index < this.terrain.cells.length ? index : -1;
    this.pinnedSelection = pinned && this.selectedIndex >= 0;
    this.selected.value = this.selectedIndex >= 0 ? this.terrain.cells[this.selectedIndex] : null;
    this.applyColors();
    this.updateMarker();
    this.updateTooltip();
    this.draw();
  }

  private clearSelection(): void {
    if (this.selectedIndex !== -1 || this.selected.value) this.setSelected(-1, false);
    else {
      this.selectedIndex = -1;
      this.pinnedSelection = false;
      this.selected.value = null;
      this.tooltip.value = null;
    }
  }

  private rebuildTerrain(animate = true): void {
    const previous = this.heights.slice();
    const previousCount = this.terrain.cells.length;
    this.replaying = false;
    this.terrain = buildTerrain(this.days.value ?? [], this.options.scale.value);
    const shouldPlayIntro = !this.introPlayed && this.terrain.cells.length > 0;
    if (shouldPlayIntro) this.introPlayed = true;
    this.clearSelection();
    this.targetHeights.fill(0);
    this.startHeights.fill(0);
    this.heights.fill(0);
    for (let i = 0; i < Math.min(this.terrain.cells.length, CAPACITY); i++) {
      this.targetHeights[i] = this.terrain.cells[i].height;
      this.startHeights[i] = i < previousCount ? previous[i] : 0;
      this.heights[i] = this.startHeights[i];
    }
    this.baseColors = [];
    this.rebuildAxes();
    if (!animate || this.paused.value || this.reduced?.matches) {
      this.heights.set(this.targetHeights);
      this.animating = false;
      this.updateInstances();
      this.draw();
      this.updateAdaptiveLabels();
      return;
    }
    if (shouldPlayIntro) {
      this.heights.fill(MIN_HEIGHT);
      this.replayStart = performance.now();
      this.replaying = true;
      this.animating = false;
      this.updateInstances();
      this.resume();
      return;
    }
    this.animationStart = performance.now();
    this.animating = true;
    this.updateInstances();
    this.resume();
  }

  private updateFitGeometry(rotationX: number, rotationY: number): void {
    if (!this.threeModule || !this.fitCenter) return;
    const rotation = new this.threeModule.Euler(rotationX, rotationY, 0);
    const halfX = ((FIT_WEEKS * CELL_SPACING + 0.18) / 2) * GRID_SCALE;
    const halfZ = ((7 * CELL_SPACING + 0.18) / 2) * GRID_SCALE;
    this.fitCorners = [];
    this.fitCenter.set(0, 0, 0);
    for (const x of [-halfX, halfX]) {
      for (const y of [0, MAX_HEIGHT]) {
        for (const z of [-halfZ, halfZ]) {
          const corner = new this.threeModule.Vector3(x, y, z).applyEuler(rotation);
          this.fitCorners.push(corner);
          this.fitCenter.add(corner);
        }
      }
    }
    this.fitCenter.divideScalar(this.fitCorners.length);
    this.fitRotationX = rotationX;
    this.fitRotationY = rotationY;
  }

  private placeCamera(distance: number): void {
    if (!this.cameraRef || !this.fitCenter || !this.fitDirection) return;
    this.cameraRef.position.copy(this.fitCenter).addScaledVector(this.fitDirection, distance);
    this.cameraRef.lookAt(this.fitCenter);
    this.cameraRef.updateMatrixWorld(true);
  }

  private calculateFitDistance(width: number, height: number): number {
    if (!this.cameraRef || !this.fitCenter || !this.fitDirection || !this.scratchVector || !this.fitCorners.length)
      return this.fittedDistance;
    const camera = this.cameraRef;
    const center = this.fitCenter;
    const direction = this.fitDirection;
    const scratch = this.scratchVector;
    camera.aspect = Math.max(0.1, width / Math.max(1, height));
    camera.updateProjectionMatrix();
    const measure = (distance: number): { x: number; y: number } => {
      camera.position.copy(center).addScaledVector(direction, distance);
      camera.lookAt(center);
      camera.updateMatrixWorld(true);
      let x = 0;
      let y = 0;
      for (const corner of this.fitCorners) {
        scratch.copy(corner).project(camera);
        x = Math.max(x, Math.abs(scratch.x));
        y = Math.max(y, Math.abs(scratch.y));
      }
      return { x, y };
    };
    const margin = this.options.view.value === 'side' ? 0.9 : FIT_MARGIN;
    const fits = (distance: number): boolean => {
      const extent = measure(distance);
      return extent.x <= margin && extent.y <= margin;
    };
    let low = 4;
    let high = 24;
    while (!fits(high) && high < 160) high *= 1.5;
    for (let i = 0; i < 30; i++) {
      const middle = (low + high) / 2;
      if (fits(middle)) high = middle;
      else low = middle;
    }
    return high;
  }

  private fitCamera(width: number, height: number, apply = true): void {
    if (!this.cameraRef) return;
    this.hostWidth = width;
    this.hostHeight = height;
    this.fittedDistance = this.calculateFitDistance(width, height);
    if (apply && !this.viewTween && !this.zoomTween) {
      this.cameraDistance = this.fittedDistance * this.zoomFactor;
      this.placeCamera(this.cameraDistance);
    }
    this.cameraRef.updateProjectionMatrix();
  }

  private transitionToView(next: TerrainView): void {
    if (!this.initialized) {
      const rotation = VIEW_ROTATIONS[next];
      this.baseRotationX = rotation.x;
      this.baseRotationY = rotation.y;
      return;
    }
    const rotation = VIEW_ROTATIONS[next];
    const fromX = this.baseRotationX;
    const fromY = this.baseRotationY;
    const fromDistance = this.cameraDistance;
    this.updateFitGeometry(rotation.x, rotation.y);
    this.fitCamera(this.hostWidth, this.hostHeight, false);
    const toDistance = this.fittedDistance * this.zoomFactor;
    if (this.reduced?.matches) {
      this.baseRotationX = rotation.x;
      this.baseRotationY = rotation.y;
      this.terrainGroup?.rotation.set(this.baseRotationX, this.baseRotationY, 0);
      this.cameraDistance = toDistance;
      this.placeCamera(this.cameraDistance);
      this.viewTween = null;
      this.updateTooltip();
      this.draw();
      this.updateAdaptiveLabels();
      return;
    }
    this.viewTween = {
      start: performance.now(),
      duration: 600,
      fromX,
      fromY,
      toX: rotation.x,
      toY: rotation.y,
      fromDistance,
      toDistance,
    };
    this.zoomTween = null;
    this.resume();
  }

  private tick(now: number): void {
    this.frame = 0;
    if (!this.terrainGroup) return;
    if ((this.paused.value && !this.replaying) || !this.visible || document.hidden) return;
    let changed = false;
    if (this.animating) {
      const progress = Math.min(1, (now - this.animationStart) / 700);
      const eased = easeOutCubic(progress);
      for (let i = 0; i < Math.min(this.terrain.cells.length, CAPACITY); i++) {
        this.heights[i] = this.startHeights[i] + (this.targetHeights[i] - this.startHeights[i]) * eased;
      }
      if (progress >= 1) {
        this.heights.set(this.targetHeights);
        this.animating = false;
      }
      this.updateInstances();
      changed = true;
    }
    if (this.replaying) {
      const count = Math.min(this.terrain.cells.length, CAPACITY);
      const total = 3000;
      const rise = 620;
      let complete = true;
      for (let i = 0; i < count; i++) {
        const start = count <= 1 ? 0 : (i / (count - 1)) * (total - rise);
        const progress = Math.max(0, Math.min(1, (now - this.replayStart - start) / rise));
        if (progress < 1) complete = false;
        this.heights[i] = MIN_HEIGHT + (this.targetHeights[i] - MIN_HEIGHT) * easeOutCubic(progress);
      }
      if (complete) {
        this.heights.set(this.targetHeights);
        this.replaying = false;
      }
      this.updateInstances();
      changed = true;
    }
    if (this.viewTween) {
      const progress = Math.min(1, (now - this.viewTween.start) / this.viewTween.duration);
      const eased = easeOutCubic(progress);
      this.baseRotationX = this.viewTween.fromX + (this.viewTween.toX - this.viewTween.fromX) * eased;
      this.baseRotationY = this.viewTween.fromY + (this.viewTween.toY - this.viewTween.fromY) * eased;
      this.terrainGroup.rotation.set(this.baseRotationX, this.baseRotationY, 0);
      this.cameraDistance =
        this.viewTween.fromDistance + (this.viewTween.toDistance - this.viewTween.fromDistance) * eased;
      this.placeCamera(this.cameraDistance);
      if (progress >= 1) this.viewTween = null;
      changed = true;
    } else if (this.zoomTween) {
      const progress = Math.min(1, (now - this.zoomTween.start) / this.zoomTween.duration);
      const eased = easeOutCubic(progress);
      this.cameraDistance = this.zoomTween.from + (this.zoomTween.to - this.zoomTween.from) * eased;
      this.placeCamera(this.cameraDistance);
      if (progress >= 1) this.zoomTween = null;
      changed = true;
    }
    if (!this.drag && this.selectedIndex === -1 && !this.viewTween && this.options.view.value === 'iso') {
      this.terrainGroup.rotation.y = this.baseRotationY + Math.sin(now * 0.00045) * 0.12;
      changed = true;
    }
    if (changed) this.updateTooltip();
    this.draw();
    this.updateAdaptiveLabels();
    this.frame = requestAnimationFrame(this.tick);
  }

  private resume(): void {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    if ((!this.paused.value || this.replaying) && this.visible && !document.hidden && this.initialized)
      this.frame = requestAnimationFrame(this.tick);
    else this.draw();
  }

  toggle(): void {
    this.paused.value = !this.paused.value;
    if (this.paused.value && this.animating) {
      this.heights.set(this.targetHeights);
      this.animating = false;
      this.updateInstances();
    }
    this.resume();
  }

  reset(): void {
    this.zoomFactor = 1;
    this.options.view.value = 'iso';
    this.clearSelection();
    this.transitionToView('iso');
    this.updateAdaptiveLabels();
  }

  zoom(delta: number): void {
    if (!this.initialized || !Number.isFinite(delta) || delta <= 0) return;
    this.zoomFactor = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.zoomFactor * delta));
    const to = this.fittedDistance * this.zoomFactor;
    if (this.reduced?.matches) {
      this.cameraDistance = to;
      this.placeCamera(this.cameraDistance);
      this.draw();
      this.updateAdaptiveLabels();
      return;
    }
    this.zoomTween = { start: performance.now(), duration: 240, from: this.cameraDistance, to };
    this.updateAdaptiveLabels();
    this.resume();
  }

  replay(): void {
    if (!this.initialized || !this.terrain.cells.length) return;
    this.animating = false;
    if (this.reduced?.matches) {
      this.heights.set(this.targetHeights);
      this.updateInstances();
      this.draw();
      return;
    }
    this.heights.fill(MIN_HEIGHT);
    this.replayStart = performance.now();
    this.replaying = true;
    this.updateInstances();
    this.resume();
  }

  private pick(clientX: number, clientY: number): number {
    const canvas = this.canvasRef.value;
    if (!canvas || !this.cameraRef || !this.mesh || !this.raycaster || !this.pointerNdc || !this.mesh.count) return -1;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return -1;
    this.pointerNdc.set(((clientX - rect.left) / rect.width) * 2 - 1, -(((clientY - rect.top) / rect.height) * 2 - 1));
    this.raycaster.setFromCamera(this.pointerNdc, this.cameraRef);
    const hit = this.raycaster.intersectObject(this.mesh, false)[0];
    return typeof hit?.instanceId === 'number' && hit.instanceId < this.mesh.count ? hit.instanceId : -1;
  }

  handleKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.clearSelection();
      this.draw();
      return;
    }
    if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      this.zoom(0.86);
      return;
    }
    if (event.key === '-' || event.key === '_') {
      event.preventDefault();
      this.zoom(1.16);
      return;
    }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    this.setSelected(moveSelection(this.terrain, this.selectedIndex, event.key), true);
  }

  dataChanged(): void {
    if (this.initialized) this.rebuildTerrain(true);
  }

  scaleChanged(): void {
    if (this.initialized) this.rebuildTerrain(true);
  }

  viewChanged(next: TerrainView): void {
    this.transitionToView(next);
    if (this.initialized) this.rebuildAxes();
  }

  labelsChanged(): void {
    if (this.initialized) {
      this.rebuildAxes();
      this.draw();
    }
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    try {
      const [THREE, css2d] = await Promise.all([import('three'), import('three/addons/renderers/CSS2DRenderer.js')]);
      this.threeModule = THREE;
      const canvas = this.canvasRef.value;
      const host = this.hostRef.value;
      if (this.disposed || !canvas || !host || this.initialized) return;
      this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.labelRenderer = new css2d.CSS2DRenderer();
      this.labelRenderer.domElement.className = 'terrain-label-layer';
      host.appendChild(this.labelRenderer.domElement);
      this.labelObjectCtor = css2d.CSS2DObject;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 80);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x30415e, 2.0));
      const light = new THREE.DirectionalLight(0xffffff, 3);
      light.position.set(3, 5, 6);
      light.castShadow = true;
      light.shadow.mapSize.set(1024, 1024);
      light.shadow.camera.left = -8;
      light.shadow.camera.right = 8;
      light.shadow.camera.top = 8;
      light.shadow.camera.bottom = -8;
      light.shadow.camera.near = 0.5;
      light.shadow.camera.far = 18;
      scene.add(light);
      const fill = new THREE.DirectionalLight(0x80cfff, 1.5);
      fill.position.set(-4, 0, -2);
      scene.add(fill);
      this.terrainGroup = new THREE.Group();
      this.terrainGroup.scale.set(GRID_SCALE, 1, GRID_SCALE);
      this.terrainGroup.rotation.set(DEFAULT_ROTATION_X, DEFAULT_ROTATION_Y, 0);
      scene.add(this.terrainGroup);
      this.sceneRef = scene;
      this.cameraRef = camera;
      this.dummy = new THREE.Object3D();
      this.raycaster = new THREE.Raycaster();
      this.pointerNdc = new THREE.Vector2();
      this.scratchVector = new THREE.Vector3();
      this.fitDirection = new THREE.Vector3(0, 5.5, 10).normalize();
      this.fitCenter = new THREE.Vector3();
      this.lineColor = new THREE.Color();
      this.accentColor = new THREE.Color();
      this.textColor = new THREE.Color();
      this.surfaceColor = new THREE.Color();
      this.updateFitGeometry(this.fitRotationX, this.fitRotationY);

      const geometry = new THREE.BoxGeometry(0.18, 1, 0.18);
      geometry.translate(0, 0.5, 0);
      const material = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.04 });
      this.mesh = new THREE.InstancedMesh(geometry, material, CAPACITY);
      this.mesh.count = 0;
      this.mesh.castShadow = true;
      this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.terrainGroup.add(this.mesh);
      const capGeometry = new THREE.BoxGeometry(0.18, CAP_THICKNESS, 0.18);
      const capMaterial = new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0.03 });
      this.capMesh = new THREE.InstancedMesh(capGeometry, capMaterial, CAPACITY);
      this.capMesh.count = 0;
      this.capMesh.castShadow = true;
      this.capMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.terrainGroup.add(this.capMesh);
      const plateGeometry = new THREE.BoxGeometry(1, 1, 1);
      const plateMaterial = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0 });
      this.plate = new THREE.Mesh(plateGeometry, plateMaterial);
      this.plate.position.y = -0.025;
      this.plate.receiveShadow = true;
      this.terrainGroup.add(this.plate);
      const markerGeometry = new THREE.BufferGeometry();
      markerGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const markerMaterial = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.95 });
      this.marker = new THREE.Line(markerGeometry, markerMaterial);
      this.marker.visible = false;
      this.terrainGroup.add(this.marker);
      this.disposables = [
        geometry,
        material,
        capGeometry,
        capMaterial,
        plateGeometry,
        plateMaterial,
        markerGeometry,
        markerMaterial,
      ];

      this.initialized = true;
      this.heights = new Float32Array(CAPACITY);
      this.targetHeights = new Float32Array(CAPACITY);
      this.startHeights = new Float32Array(CAPACITY);
      this.rebuildTerrain(true);

      const resize = new ResizeObserver(() => {
        if (!this.renderer || !host) return;
        this.renderer.setSize(host.clientWidth, host.clientHeight, false);
        this.labelRenderer?.setSize(host.clientWidth, host.clientHeight);
        this.fitCamera(host.clientWidth, host.clientHeight);
        this.draw();
        this.updateAdaptiveLabels();
      });
      resize.observe(host);
      this.renderer.setSize(host.clientWidth, host.clientHeight, false);
      this.labelRenderer.setSize(host.clientWidth, host.clientHeight);
      this.fitCamera(host.clientWidth, host.clientHeight);

      const visibility = new IntersectionObserver((entries) => {
        this.visible = entries[0].isIntersecting;
        this.resume();
      });
      visibility.observe(canvas);

      const onPointerDown = (event: PointerEvent): void => {
        if (this.terrainGroup) {
          this.baseRotationX = this.terrainGroup.rotation.x;
          this.baseRotationY = this.terrainGroup.rotation.y;
        }
        this.drag = {
          x: event.clientX,
          y: event.clientY,
          startX: event.clientX,
          startY: event.clientY,
          pointerType: event.pointerType,
        };
        canvas.setPointerCapture(event.pointerId);
      };
      const onPointerMove = (event: PointerEvent): void => {
        if (this.drag) {
          if (this.drag.pointerType !== 'touch' && this.terrainGroup) {
            this.baseRotationY += (event.clientX - this.drag.x) * 0.008;
            this.baseRotationX = Math.max(
              -0.6,
              Math.min(Math.PI / 2, this.baseRotationX + (event.clientY - this.drag.y) * 0.004),
            );
            this.terrainGroup.rotation.set(this.baseRotationX, this.baseRotationY, 0);
            this.drag.x = event.clientX;
            this.drag.y = event.clientY;
            this.updateTooltip();
            this.draw();
            this.updateAdaptiveLabels();
          }
          return;
        }
        if (event.pointerType === 'touch') return;
        const hit = this.pick(event.clientX, event.clientY);
        if (hit >= 0) this.setSelected(hit, false);
        else if (!this.pinnedSelection) this.clearSelection();
      };
      const onPointerUp = (event: PointerEvent): void => {
        if (!this.drag) return;
        const movement = Math.hypot(event.clientX - this.drag.startX, event.clientY - this.drag.startY);
        const wasTap = movement < 4;
        this.drag = null;
        if (wasTap) {
          const hit = this.pick(event.clientX, event.clientY);
          if (hit >= 0) this.setSelected(hit, true);
          else this.clearSelection();
        }
      };
      const release = (): void => {
        this.drag = null;
      };
      const onPointerLeave = (): void => {
        if (!this.pinnedSelection && !this.drag) this.clearSelection();
      };
      const onWheel = (event: WheelEvent): void => {
        if (!event.ctrlKey && !event.metaKey) return;
        event.preventDefault();
        this.zoom(event.deltaY > 0 ? 1.12 : 0.9);
      };
      const onDoubleClick = (event: MouseEvent): void => {
        if (this.pick(event.clientX, event.clientY) >= 0) return;
        event.preventDefault();
        this.clearSelection();
        this.reset();
      };
      const onReduced = (): void => {
        this.paused.value = this.reduced?.matches ?? false;
        if (this.paused.value && this.animating) {
          this.heights.set(this.targetHeights);
          this.animating = false;
          this.updateInstances();
        }
        if (this.paused.value && this.replaying) {
          this.heights.set(this.targetHeights);
          this.replaying = false;
          this.updateInstances();
        }
        this.resume();
      };
      const onVisibility = (): void => this.resume();
      const onTheme = (): void => {
        this.applyColors();
        this.draw();
      };
      const onLost = (event: Event): void => {
        event.preventDefault();
        if (this.frame) cancelAnimationFrame(this.frame);
        host.classList.add('terrain-unavailable');
      };
      const onRestored = (): void => {
        host.classList.remove('terrain-unavailable');
        this.resume();
      };
      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointercancel', release);
      canvas.addEventListener('pointerleave', onPointerLeave);
      canvas.addEventListener('wheel', onWheel, { passive: false });
      canvas.addEventListener('dblclick', onDoubleClick);
      this.reduced?.addEventListener('change', onReduced);
      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('portfolio:themechange', onTheme);
      canvas.addEventListener('webglcontextlost', onLost);
      canvas.addEventListener('webglcontextrestored', onRestored);
      this.cleanup = () => {
        resize.disconnect();
        visibility.disconnect();
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', release);
        canvas.removeEventListener('pointerleave', onPointerLeave);
        canvas.removeEventListener('wheel', onWheel);
        canvas.removeEventListener('dblclick', onDoubleClick);
        this.reduced?.removeEventListener('change', onReduced);
        document.removeEventListener('visibilitychange', onVisibility);
        window.removeEventListener('portfolio:themechange', onTheme);
        canvas.removeEventListener('webglcontextlost', onLost);
        canvas.removeEventListener('webglcontextrestored', onRestored);
        if (this.frame) cancelAnimationFrame(this.frame);
        this.clearAxes();
        for (const disposable of this.disposables) disposable.dispose();
        this.labelRenderer?.domElement.remove();
        this.renderer?.dispose();
      };
      this.transitionToView(this.options.view.value);
      this.resume();
    } catch {
      this.failed.value = true;
    }
  }

  dispose(): void {
    this.disposed = true;
    this.cleanup?.();
  }
}
