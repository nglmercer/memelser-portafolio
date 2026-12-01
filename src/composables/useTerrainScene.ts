import type * as THREE from 'three';
import type { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { onBeforeUnmount, ref, watch, type Ref } from 'vue';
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
} from '../three/terrainModel';

export type TerrainView = 'iso' | 'top' | 'side';

export interface TerrainScene {
  paused: Ref<boolean>;
  failed: Ref<boolean>;
  selected: Ref<TerrainCell | null>;
  tooltip: Ref<{ x: number; y: number } | null>;
  toggle: () => void;
  reset: () => void;
  init: () => Promise<void>;
  handleKey: (event: KeyboardEvent) => void;
  zoom: (delta: number) => void;
  replay: () => void;
}

interface TerrainSceneOptions {
  scale: Readonly<Ref<HeightScale>>;
  view: Ref<TerrainView>;
  locale: Readonly<Ref<string>>;
  axisLabel: Readonly<Ref<string>>;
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

export function useTerrainScene(
  canvasRef: Ref<HTMLCanvasElement | null>,
  hostRef: Ref<HTMLElement | null>,
  days: Readonly<Ref<ActivityDay[]>>,
  options: TerrainSceneOptions,
): TerrainScene {
  const paused = ref(false);
  const failed = ref(false);
  const selected = ref<TerrainCell | null>(null);
  const tooltip = ref<{ x: number; y: number } | null>(null);
  let threeModule: typeof import('three') | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  let labelRenderer: CSS2DRenderer | null = null;
  let labelObjectCtor: typeof CSS2DObject | null = null;
  let sceneRef: THREE.Scene | null = null;
  let cameraRef: THREE.PerspectiveCamera | null = null;
  let terrainGroup: THREE.Group | null = null;
  let mesh: THREE.InstancedMesh | null = null;
  let capMesh: THREE.InstancedMesh | null = null;
  let plate: THREE.Mesh | null = null;
  let dummy: THREE.Object3D | null = null;
  let raycaster: THREE.Raycaster | null = null;
  let pointerNdc: THREE.Vector2 | null = null;
  let scratchVector: THREE.Vector3 | null = null;
  let marker: THREE.Line | null = null;
  let frame = 0;
  let visible = true;
  let drag: { x: number; y: number; startX: number; startY: number; pointerType: string } | null = null;
  let cleanup: (() => void) | null = null;
  let disposed = false;
  let initialized = false;
  let terrain: Terrain = { cells: [], weeks: 0, max: 0, total: 0 };
  let selectedIndex = -1;
  let pinnedSelection = false;
  let baseRotationX = DEFAULT_ROTATION_X;
  let baseRotationY = DEFAULT_ROTATION_Y;
  let heights = new Float32Array(CAPACITY);
  let targetHeights = new Float32Array(CAPACITY);
  let startHeights = new Float32Array(CAPACITY);
  let animationStart = 0;
  let animating = false;
  let replaying = false;
  let replayStart = 0;
  let introPlayed = false;
  let baseColors: THREE.Color[] = [];
  let lineColor: THREE.Color | null = null;
  let accentColor: THREE.Color | null = null;
  let textColor: THREE.Color | null = null;
  let surfaceColor: THREE.Color | null = null;
  let fitCenter: THREE.Vector3 | null = null;
  let fitDirection: THREE.Vector3 | null = null;
  let fitCorners: THREE.Vector3[] = [];
  let fitRotationX = DEFAULT_ROTATION_X;
  let fitRotationY = DEFAULT_ROTATION_Y;
  let fittedDistance = 12;
  let cameraDistance = 12;
  let zoomFactor = 1;
  let hostWidth = 1;
  let hostHeight = 1;
  let viewTween: {
    start: number;
    duration: number;
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    fromDistance: number;
    toDistance: number;
  } | null = null;
  let zoomTween: { start: number; duration: number; from: number; to: number } | null = null;
  let labelObjects: SceneLabel[] = [];
  let axisObjects: THREE.Object3D[] = [];
  let axisMaterials: THREE.LineBasicMaterial[] = [];
  let disposables: { dispose: () => void }[] = [];

  const reduced =
    typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  paused.value = reduced?.matches ?? false;

  function draw(): void {
    if (renderer && sceneRef && cameraRef) {
      renderer.render(sceneRef, cameraRef);
      labelRenderer?.render(sceneRef, cameraRef);
    }
  }

  function easeOutCubic(t: number): number {
    return 1 - Math.pow(1 - t, 3);
  }

  function plateWidth(): number {
    return Math.max(terrain.weeks * CELL_SPACING + 0.18, 7 * CELL_SPACING + 0.18);
  }

  function plateDepth(): number {
    return 7 * CELL_SPACING + 0.18;
  }

  function updatePlate(): void {
    if (!plate) return;
    plate.scale.set(plateWidth(), 0.035, plateDepth());
  }

  function updateMarker(): void {
    if (!marker || !threeModule) return;
    const attribute = marker.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (!attribute) return;
    if (selectedIndex < 0 || !terrain.cells[selectedIndex]) {
      marker.visible = false;
      attribute.needsUpdate = true;
      return;
    }
    const cell = terrain.cells[selectedIndex];
    const [x, z] = cellPosition(cell, terrain.weeks);
    const top = (heights[selectedIndex] ?? cell.height) + 0.34;
    attribute.setXYZ(0, x, 0, z);
    attribute.setXYZ(1, x, top, z);
    attribute.needsUpdate = true;
    marker.visible = true;
  }

  function updateTooltip(): void {
    const host = hostRef.value;
    if (!host || !cameraRef || !terrainGroup || selectedIndex < 0 || !terrain.cells[selectedIndex]) {
      tooltip.value = null;
      return;
    }
    const cell = terrain.cells[selectedIndex];
    const [x, z] = cellPosition(cell, terrain.weeks);
    if (!scratchVector) return;
    scratchVector.set(x, heights[selectedIndex] ?? cell.height, z);
    terrainGroup.localToWorld(scratchVector);
    scratchVector.project(cameraRef);
    tooltip.value = {
      x: ((scratchVector.x + 1) / 2) * host.clientWidth,
      y: ((1 - scratchVector.y) / 2) * host.clientHeight,
    };
  }

  function updateInstances(): void {
    if (!mesh || !dummy) return;
    const count = Math.min(terrain.cells.length, CAPACITY);
    mesh.count = count;
    if (capMesh) capMesh.count = count;
    for (let i = 0; i < count; i++) {
      const cell = terrain.cells[i];
      const [x, z] = cellPosition(cell, terrain.weeks);
      const height = Math.max(0.001, heights[i] ?? cell.height);
      dummy.position.set(x, 0, z);
      dummy.scale.set(1, height, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (capMesh) {
        dummy.position.set(x, height + CAP_THICKNESS / 2, z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        capMesh.setMatrixAt(i, dummy.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (capMesh) capMesh.instanceMatrix.needsUpdate = true;
    updatePlate();
    updateMarker();
    updateTooltip();
  }

  function applyColors(): void {
    if (!mesh || !lineColor || !accentColor || !textColor || !surfaceColor) return;
    const styles = getComputedStyle(document.documentElement);
    lineColor.set(styles.getPropertyValue('--line').trim() || '#30332b');
    accentColor.set(styles.getPropertyValue('--accent').trim() || '#d0ff71');
    textColor.set(styles.getPropertyValue('--text').trim() || '#f3f4ec');
    surfaceColor.set(styles.getPropertyValue('--surface').trim() || '#171916');
    const line = lineColor;
    const accent = accentColor;
    const surface = surfaceColor;
    const text = textColor;
    baseColors = terrain.cells.map((_, i) => {
      const ratio = Math.max(0, Math.min(1, ((targetHeights[i] ?? MIN_HEIGHT) - MIN_HEIGHT) / (MAX_HEIGHT - MIN_HEIGHT)));
      return line.clone().lerp(accent, ratio);
    });
    for (let i = 0; i < Math.min(terrain.cells.length, CAPACITY); i++) {
      const color = baseColors[i].clone();
      const capColor = baseColors[i].clone().lerp(text, 0.18);
      if (selectedIndex >= 0) {
        if (i === selectedIndex) {
          color.lerp(text, 0.62);
          capColor.lerp(text, 0.62);
        } else {
          color.lerp(surface, 0.45);
          capColor.lerp(surface, 0.45);
        }
      }
      mesh.setColorAt(i, color);
      capMesh?.setColorAt(i, capColor);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (capMesh?.instanceColor) capMesh.instanceColor.needsUpdate = true;
    if (plate) {
      const material = plate.material as THREE.MeshStandardMaterial;
      material.color.set(styles.getPropertyValue('--surface').trim() || '#171916');
    }
    for (const material of axisMaterials) {
      material.color.set(styles.getPropertyValue('--line').trim() || '#30332b');
    }
    if (marker) (marker.material as THREE.LineBasicMaterial).color.set(styles.getPropertyValue('--text').trim() || '#f3f4ec');
  }

  function clearAxes(): void {
    if (terrainGroup) for (const object of axisObjects) terrainGroup.remove(object);
    for (const object of axisObjects) {
      object.traverse((child) => {
        const line = child as THREE.Line;
        line.geometry?.dispose();
        const material = line.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(material)) for (const item of material) item.dispose();
        else material?.dispose();
      });
    }
    axisObjects = [];
    axisMaterials = [];
    if (terrainGroup) for (const label of labelObjects) terrainGroup.remove(label.object);
    for (const label of labelObjects) label.object.element.remove();
    labelObjects = [];
  }

  function addAxisLine(points: THREE.Vector3[], opacity: number): void {
    if (!threeModule || !terrainGroup) return;
    const geometry = new threeModule.BufferGeometry().setFromPoints(points);
    const material = new threeModule.LineBasicMaterial({ transparent: true, opacity });
    const line = new threeModule.Line(geometry, material);
    terrainGroup.add(line);
    axisObjects.push(line);
    axisMaterials.push(material);
  }

  function addAxisSegments(points: THREE.Vector3[], opacity: number): void {
    if (!threeModule || !terrainGroup) return;
    const geometry = new threeModule.BufferGeometry().setFromPoints(points);
    const material = new threeModule.LineBasicMaterial({ transparent: true, opacity });
    const line = new threeModule.LineSegments(geometry, material);
    terrainGroup.add(line);
    axisObjects.push(line);
    axisMaterials.push(material);
  }

  function addLabel(
    text: string,
    x: number,
    y: number,
    z: number,
    className: string,
    kind: SceneLabelKind,
    monthIndex = -1,
    centerX = 0.5,
  ): void {
    if (!labelObjectCtor || !terrainGroup) return;
    const element = document.createElement('div');
    element.className = className;
    element.textContent = text;
    const label = new labelObjectCtor(element);
    label.position.set(x, y, z);
    label.center.set(centerX, 0.5);
    terrainGroup.add(label);
    labelObjects.push({ object: label, kind, monthIndex });
  }

  function updateAdaptiveLabels(): void {
    const host = hostRef.value;
    if (!host || !cameraRef || !terrainGroup || !scratchVector) return;
    const fadeCloseLabels = zoomFactor <= CLOSE_LABEL_ZOOM;
    const monthLabels: {
      label: SceneLabel;
      center: number;
      left: number;
      right: number;
    }[] = [];

    terrainGroup.updateMatrixWorld(true);
    for (const label of labelObjects) {
      const element = label.object.element;
      if (label.kind === 'scale' || label.kind === 'weekday') {
        element.style.opacity = fadeCloseLabels ? '0' : '';
      }
      if (label.kind !== 'month') continue;
      label.object.getWorldPosition(scratchVector);
      scratchVector.project(cameraRef);
      const center = ((scratchVector.x + 1) / 2) * host.clientWidth;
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
    const sideView = options.view.value === 'side';
    const forcedFirst = monthLabels.find((item) => item.label.monthIndex === firstIndex) ?? monthLabels[0];
    const forcedLast = monthLabels.find((item) => item.label.monthIndex === lastIndex) ?? monthLabels.at(-1);
    const overlaps = (
      a: (typeof monthLabels)[number],
      b: (typeof monthLabels)[number],
    ): boolean => a.left < b.right + gap && b.left < a.right + gap;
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

  function rebuildAxes(): void {
    if (!threeModule || !initialized) return;
    clearAxes();
    const halfX = plateWidth() / 2;
    const halfZ = plateDepth() / 2;
    const axisX = -halfX - 0.14;
    const backZ = -halfZ;
    const ticks = scaleTicks(terrain.max, options.scale.value);
    const numberFormat = new Intl.NumberFormat(String(options.locale.value));
    const sideView = options.view.value === 'side';

    if (options.view.value === 'iso') {
      addAxisLine(
        [new threeModule.Vector3(axisX, 0, backZ), new threeModule.Vector3(axisX, MAX_HEIGHT, backZ)],
        0.55,
      );
      const tickLines: THREE.Vector3[] = [];
      const guides: THREE.Vector3[] = [];
      const showTickLabel = ticks.map(() => false);
      const minimumLabelGap = hostWidth < 500 ? 0.72 : 0.5;
      let lastShownTick = -1;
      for (const [index, tick] of ticks.entries()) {
        const isLast = index === ticks.length - 1;
        const farEnough = lastShownTick < 0 || tick.height - ticks[lastShownTick].height > minimumLabelGap;
        if (tick.count === 0 || farEnough || isLast) {
          if (isLast && !farEnough && lastShownTick >= 0 && ticks[lastShownTick].count !== 0) showTickLabel[lastShownTick] = false;
          showTickLabel[index] = true;
          lastShownTick = index;
        }
      }
      for (const [tickIndex, tick] of ticks.entries()) {
        tickLines.push(
          new threeModule.Vector3(axisX - 0.055, tick.height, backZ),
          new threeModule.Vector3(axisX + 0.055, tick.height, backZ),
        );
        guides.push(
          new threeModule.Vector3(-halfX, tick.height, backZ),
          new threeModule.Vector3(halfX, tick.height, backZ),
        );
        if (showTickLabel[tickIndex]) {
          addLabel(
            numberFormat.format(tick.count),
            axisX - 0.18,
            tick.height,
            backZ,
            'terrain-axis-label terrain-axis-tick',
            'scale',
          );
        }
      }
      addAxisSegments(tickLines, 0.65);
      addAxisSegments(guides, 0.2);
      addLabel(
        options.axisLabel.value,
        axisX - 0.55,
        MAX_HEIGHT + 0.25,
        backZ,
        'terrain-axis-label terrain-axis-title',
        'scale',
      );
    }

    const monthFormatter = new Intl.DateTimeFormat(String(options.locale.value), { month: 'short', timeZone: 'UTC' });
    const marks = monthMarks(terrain);
    const gridLines: THREE.Vector3[] = [];
    for (const [index, mark] of marks.entries()) {
      if (sideView && index !== 0 && index !== marks.length - 1) continue;
      const x = (mark.week - (terrain.weeks - 1) / 2) * CELL_SPACING;
      const label = monthFormatter.format(new Date(mark.month + '-01T12:00:00Z'));
      if (sideView) {
        // In profile, z is the viewing depth. Put the endpoint months slightly
        // below the base instead so they form a stable baseline rather than a
        // vertical stack of edge-on labels.
        const inset = index === 0 ? 0.28 : -0.28;
        addLabel(
          label,
          x + inset,
          -0.1,
          0,
          'terrain-axis-label terrain-month-label terrain-month-label-side',
          'month',
          index,
        );
      } else {
        addLabel(
          label,
          x,
          0.03,
          halfZ + 0.18,
          'terrain-axis-label terrain-month-label',
          'month',
          index,
        );
      }
      if (!sideView && index > 0) {
        const boundary = x - CELL_SPACING / 2;
        gridLines.push(
          new threeModule.Vector3(boundary, 0.006, -halfZ),
          new threeModule.Vector3(boundary, 0.006, halfZ),
        );
      }
    }
    if (!sideView) addAxisSegments(gridLines, 0.22);

    if (options.view.value === 'top') {
      const weekdayFormatter = new Intl.DateTimeFormat(String(options.locale.value), { weekday: 'narrow', timeZone: 'UTC' });
      for (const weekday of [1, 3, 5]) {
        const label = weekdayFormatter.format(new Date(Date.UTC(2024, 0, weekday, 12)));
        addLabel(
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
    applyColors();
    draw();
    updateAdaptiveLabels();
  }

  function setSelected(index: number, pinned: boolean): void {
    selectedIndex = index >= 0 && index < terrain.cells.length ? index : -1;
    pinnedSelection = pinned && selectedIndex >= 0;
    selected.value = selectedIndex >= 0 ? terrain.cells[selectedIndex] : null;
    applyColors();
    updateMarker();
    updateTooltip();
    draw();
  }

  function clearSelection(): void {
    if (selectedIndex !== -1 || selected.value) setSelected(-1, false);
    else {
      selectedIndex = -1;
      pinnedSelection = false;
      selected.value = null;
      tooltip.value = null;
    }
  }

  function rebuildTerrain(animate = true): void {
    const previous = heights.slice();
    const previousCount = terrain.cells.length;
    replaying = false;
    terrain = buildTerrain(days.value ?? [], options.scale.value);
    const shouldPlayIntro = !introPlayed && terrain.cells.length > 0;
    if (shouldPlayIntro) introPlayed = true;
    clearSelection();
    targetHeights.fill(0);
    startHeights.fill(0);
    heights.fill(0);
    for (let i = 0; i < Math.min(terrain.cells.length, CAPACITY); i++) {
      targetHeights[i] = terrain.cells[i].height;
      startHeights[i] = i < previousCount ? previous[i] : 0;
      heights[i] = startHeights[i];
    }
    baseColors = [];
    rebuildAxes();
    if (!animate || paused.value || reduced?.matches) {
      heights.set(targetHeights);
      animating = false;
      updateInstances();
      draw();
      updateAdaptiveLabels();
      return;
    }
    if (shouldPlayIntro) {
      heights.fill(MIN_HEIGHT);
      replayStart = performance.now();
      replaying = true;
      animating = false;
      updateInstances();
      resume();
      return;
    }
    animationStart = performance.now();
    animating = true;
    updateInstances();
    resume();
  }

  function updateFitGeometry(rotationX: number, rotationY: number): void {
    if (!threeModule || !fitCenter) return;
    const rotation = new threeModule.Euler(rotationX, rotationY, 0);
    const halfX = ((FIT_WEEKS * CELL_SPACING + 0.18) / 2) * GRID_SCALE;
    const halfZ = ((7 * CELL_SPACING + 0.18) / 2) * GRID_SCALE;
    fitCorners = [];
    fitCenter.set(0, 0, 0);
    for (const x of [-halfX, halfX]) {
      for (const y of [0, MAX_HEIGHT]) {
        for (const z of [-halfZ, halfZ]) {
          const corner = new threeModule.Vector3(x, y, z).applyEuler(rotation);
          fitCorners.push(corner);
          fitCenter.add(corner);
        }
      }
    }
    fitCenter.divideScalar(fitCorners.length);
    fitRotationX = rotationX;
    fitRotationY = rotationY;
  }

  function placeCamera(distance: number): void {
    if (!cameraRef || !fitCenter || !fitDirection) return;
    cameraRef.position.copy(fitCenter).addScaledVector(fitDirection, distance);
    cameraRef.lookAt(fitCenter);
    cameraRef.updateMatrixWorld(true);
  }

  function calculateFitDistance(width: number, height: number): number {
    if (!cameraRef || !fitCenter || !fitDirection || !scratchVector || !fitCorners.length) return fittedDistance;
    const camera = cameraRef;
    const center = fitCenter;
    const direction = fitDirection;
    const scratch = scratchVector;
    camera.aspect = Math.max(0.1, width / Math.max(1, height));
    camera.updateProjectionMatrix();
    const measure = (distance: number): { x: number; y: number } => {
      camera.position.copy(center).addScaledVector(direction, distance);
      camera.lookAt(center);
      camera.updateMatrixWorld(true);
      let x = 0;
      let y = 0;
      for (const corner of fitCorners) {
        scratch.copy(corner).project(camera);
        x = Math.max(x, Math.abs(scratch.x));
        y = Math.max(y, Math.abs(scratch.y));
      }
      return { x, y };
    };
    const margin = options.view.value === 'side' ? 0.9 : FIT_MARGIN;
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

  function fitCamera(width: number, height: number, apply = true): void {
    if (!cameraRef) return;
    hostWidth = width;
    hostHeight = height;
    fittedDistance = calculateFitDistance(width, height);
    if (apply && !viewTween && !zoomTween) {
      cameraDistance = fittedDistance * zoomFactor;
      placeCamera(cameraDistance);
    }
    cameraRef.updateProjectionMatrix();
  }

  function transitionToView(next: TerrainView): void {
    if (!initialized) {
      const rotation = VIEW_ROTATIONS[next];
      baseRotationX = rotation.x;
      baseRotationY = rotation.y;
      return;
    }
    const rotation = VIEW_ROTATIONS[next];
    const fromX = baseRotationX;
    const fromY = baseRotationY;
    const fromDistance = cameraDistance;
    updateFitGeometry(rotation.x, rotation.y);
    fitCamera(hostWidth, hostHeight, false);
    const toDistance = fittedDistance * zoomFactor;
    if (reduced?.matches) {
      baseRotationX = rotation.x;
      baseRotationY = rotation.y;
      terrainGroup?.rotation.set(baseRotationX, baseRotationY, 0);
      cameraDistance = toDistance;
      placeCamera(cameraDistance);
      viewTween = null;
      updateTooltip();
      draw();
      updateAdaptiveLabels();
      return;
    }
    viewTween = {
      start: performance.now(),
      duration: 600,
      fromX,
      fromY,
      toX: rotation.x,
      toY: rotation.y,
      fromDistance,
      toDistance,
    };
    zoomTween = null;
    resume();
  }

  function tick(now: number): void {
    frame = 0;
    if (!terrainGroup) return;
    if ((paused.value && !replaying) || !visible || document.hidden) return;
    let changed = false;
    if (animating) {
      const progress = Math.min(1, (now - animationStart) / 700);
      const eased = easeOutCubic(progress);
      for (let i = 0; i < Math.min(terrain.cells.length, CAPACITY); i++) {
        heights[i] = startHeights[i] + (targetHeights[i] - startHeights[i]) * eased;
      }
      if (progress >= 1) {
        heights.set(targetHeights);
        animating = false;
      }
      updateInstances();
      changed = true;
    }
    if (replaying) {
      const count = Math.min(terrain.cells.length, CAPACITY);
      const total = 3000;
      const rise = 620;
      let complete = true;
      for (let i = 0; i < count; i++) {
        const start = count <= 1 ? 0 : (i / (count - 1)) * (total - rise);
        const progress = Math.max(0, Math.min(1, (now - replayStart - start) / rise));
        if (progress < 1) complete = false;
        heights[i] = MIN_HEIGHT + (targetHeights[i] - MIN_HEIGHT) * easeOutCubic(progress);
      }
      if (complete) {
        heights.set(targetHeights);
        replaying = false;
      }
      updateInstances();
      changed = true;
    }
    if (viewTween) {
      const progress = Math.min(1, (now - viewTween.start) / viewTween.duration);
      const eased = easeOutCubic(progress);
      baseRotationX = viewTween.fromX + (viewTween.toX - viewTween.fromX) * eased;
      baseRotationY = viewTween.fromY + (viewTween.toY - viewTween.fromY) * eased;
      terrainGroup.rotation.set(baseRotationX, baseRotationY, 0);
      cameraDistance = viewTween.fromDistance + (viewTween.toDistance - viewTween.fromDistance) * eased;
      placeCamera(cameraDistance);
      if (progress >= 1) viewTween = null;
      changed = true;
    } else if (zoomTween) {
      const progress = Math.min(1, (now - zoomTween.start) / zoomTween.duration);
      const eased = easeOutCubic(progress);
      cameraDistance = zoomTween.from + (zoomTween.to - zoomTween.from) * eased;
      placeCamera(cameraDistance);
      if (progress >= 1) zoomTween = null;
      changed = true;
    }
    if (!drag && selectedIndex === -1 && !viewTween && options.view.value === 'iso') {
      terrainGroup.rotation.y = baseRotationY + Math.sin(now * 0.00045) * 0.12;
      changed = true;
    }
    if (changed) updateTooltip();
    draw();
    updateAdaptiveLabels();
    frame = requestAnimationFrame(tick);
  }

  function resume(): void {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if ((!paused.value || replaying) && visible && !document.hidden && initialized) frame = requestAnimationFrame(tick);
    else draw();
  }

  function toggle(): void {
    paused.value = !paused.value;
    if (paused.value && animating) {
      heights.set(targetHeights);
      animating = false;
      updateInstances();
    }
    resume();
  }

  function reset(): void {
    zoomFactor = 1;
    options.view.value = 'iso';
    clearSelection();
    transitionToView('iso');
    updateAdaptiveLabels();
  }

  function zoom(delta: number): void {
    if (!initialized || !Number.isFinite(delta) || delta <= 0) return;
    zoomFactor = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoomFactor * delta));
    const to = fittedDistance * zoomFactor;
    if (reduced?.matches) {
      cameraDistance = to;
      placeCamera(cameraDistance);
      draw();
      updateAdaptiveLabels();
      return;
    }
    zoomTween = { start: performance.now(), duration: 240, from: cameraDistance, to };
    updateAdaptiveLabels();
    resume();
  }

  function replay(): void {
    if (!initialized || !terrain.cells.length) return;
    animating = false;
    if (reduced?.matches) {
      heights.set(targetHeights);
      updateInstances();
      draw();
      return;
    }
    heights.fill(MIN_HEIGHT);
    replayStart = performance.now();
    replaying = true;
    updateInstances();
    resume();
  }

  function pick(clientX: number, clientY: number): number {
    const canvas = canvasRef.value;
    if (!canvas || !cameraRef || !mesh || !raycaster || !pointerNdc || !mesh.count) return -1;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return -1;
    pointerNdc.set(((clientX - rect.left) / rect.width) * 2 - 1, -(((clientY - rect.top) / rect.height) * 2 - 1));
    raycaster.setFromCamera(pointerNdc, cameraRef);
    const hit = raycaster.intersectObject(mesh, false)[0];
    return typeof hit?.instanceId === 'number' && hit.instanceId < mesh.count ? hit.instanceId : -1;
  }

  function handleKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      clearSelection();
      draw();
      return;
    }
    if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      zoom(0.86);
      return;
    }
    if (event.key === '-' || event.key === '_') {
      event.preventDefault();
      zoom(1.16);
      return;
    }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    setSelected(moveSelection(terrain, selectedIndex, event.key), true);
  }

  watch(
    days,
    () => {
      if (initialized) rebuildTerrain(true);
    },
    { flush: 'post' },
  );
  watch(options.scale, () => {
    if (initialized) rebuildTerrain(true);
  });
  watch(options.view, (next) => {
    transitionToView(next);
    if (initialized) rebuildAxes();
  });
  watch([options.locale, options.axisLabel], () => {
    if (initialized) {
      rebuildAxes();
      draw();
    }
  });

  async function init(): Promise<void> {
    if (initialized) return;
    try {
      const [THREE, css2d] = await Promise.all([
        import('three'),
        import('three/addons/renderers/CSS2DRenderer.js'),
      ]);
      threeModule = THREE;
      const canvas = canvasRef.value;
      const host = hostRef.value;
      if (disposed || !canvas || !host || initialized) return;
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      labelRenderer = new css2d.CSS2DRenderer();
      labelRenderer.domElement.className = 'terrain-label-layer';
      host.appendChild(labelRenderer.domElement);
      labelObjectCtor = css2d.CSS2DObject;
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
      terrainGroup = new THREE.Group();
      terrainGroup.scale.set(GRID_SCALE, 1, GRID_SCALE);
      terrainGroup.rotation.set(DEFAULT_ROTATION_X, DEFAULT_ROTATION_Y, 0);
      scene.add(terrainGroup);
      sceneRef = scene;
      cameraRef = camera;
      dummy = new THREE.Object3D();
      raycaster = new THREE.Raycaster();
      pointerNdc = new THREE.Vector2();
      scratchVector = new THREE.Vector3();
      fitDirection = new THREE.Vector3(0, 5.5, 10).normalize();
      fitCenter = new THREE.Vector3();
      lineColor = new THREE.Color();
      accentColor = new THREE.Color();
      textColor = new THREE.Color();
      surfaceColor = new THREE.Color();
      updateFitGeometry(fitRotationX, fitRotationY);

      const geometry = new THREE.BoxGeometry(0.18, 1, 0.18);
      geometry.translate(0, 0.5, 0);
      const material = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.04 });
      mesh = new THREE.InstancedMesh(geometry, material, CAPACITY);
      mesh.count = 0;
      mesh.castShadow = true;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      terrainGroup.add(mesh);
      const capGeometry = new THREE.BoxGeometry(0.18, CAP_THICKNESS, 0.18);
      const capMaterial = new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0.03 });
      capMesh = new THREE.InstancedMesh(capGeometry, capMaterial, CAPACITY);
      capMesh.count = 0;
      capMesh.castShadow = true;
      capMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      terrainGroup.add(capMesh);
      const plateGeometry = new THREE.BoxGeometry(1, 1, 1);
      const plateMaterial = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0 });
      plate = new THREE.Mesh(plateGeometry, plateMaterial);
      plate.position.y = -0.025;
      plate.receiveShadow = true;
      terrainGroup.add(plate);
      const markerGeometry = new THREE.BufferGeometry();
      markerGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const markerMaterial = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.95 });
      marker = new THREE.Line(markerGeometry, markerMaterial);
      marker.visible = false;
      terrainGroup.add(marker);
      disposables = [
        geometry,
        material,
        capGeometry,
        capMaterial,
        plateGeometry,
        plateMaterial,
        markerGeometry,
        markerMaterial,
      ];

      initialized = true;
      heights = new Float32Array(CAPACITY);
      targetHeights = new Float32Array(CAPACITY);
      startHeights = new Float32Array(CAPACITY);
      rebuildTerrain(true);

      const resize = new ResizeObserver(() => {
        if (!renderer || !host) return;
        renderer.setSize(host.clientWidth, host.clientHeight, false);
        labelRenderer?.setSize(host.clientWidth, host.clientHeight);
        fitCamera(host.clientWidth, host.clientHeight);
        draw();
        updateAdaptiveLabels();
      });
      resize.observe(host);
      renderer.setSize(host.clientWidth, host.clientHeight, false);
      labelRenderer.setSize(host.clientWidth, host.clientHeight);
      fitCamera(host.clientWidth, host.clientHeight);

      const visibility = new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        resume();
      });
      visibility.observe(canvas);

      const onPointerDown = (event: PointerEvent): void => {
        if (terrainGroup) {
          baseRotationX = terrainGroup.rotation.x;
          baseRotationY = terrainGroup.rotation.y;
        }
        drag = { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, pointerType: event.pointerType };
        canvas.setPointerCapture(event.pointerId);
      };
      const onPointerMove = (event: PointerEvent): void => {
        if (drag) {
          if (drag.pointerType !== 'touch' && terrainGroup) {
            baseRotationY += (event.clientX - drag.x) * 0.008;
            baseRotationX = Math.max(-0.6, Math.min(Math.PI / 2, baseRotationX + (event.clientY - drag.y) * 0.004));
            terrainGroup.rotation.set(baseRotationX, baseRotationY, 0);
            drag.x = event.clientX;
            drag.y = event.clientY;
            updateTooltip();
            draw();
            updateAdaptiveLabels();
          }
          return;
        }
        if (event.pointerType === 'touch') return;
        const hit = pick(event.clientX, event.clientY);
        if (hit >= 0) setSelected(hit, false);
        else if (!pinnedSelection) clearSelection();
      };
      const onPointerUp = (event: PointerEvent): void => {
        if (!drag) return;
        const movement = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
        const wasTap = movement < 4;
        drag = null;
        if (wasTap) {
          const hit = pick(event.clientX, event.clientY);
          if (hit >= 0) setSelected(hit, true);
          else clearSelection();
        }
      };
      const release = (): void => {
        drag = null;
      };
      const onPointerLeave = (): void => {
        if (!pinnedSelection && !drag) clearSelection();
      };
      const onWheel = (event: WheelEvent): void => {
        if (!event.ctrlKey && !event.metaKey) return;
        event.preventDefault();
        zoom(event.deltaY > 0 ? 1.12 : 0.9);
      };
      const onDoubleClick = (event: MouseEvent): void => {
        if (pick(event.clientX, event.clientY) >= 0) return;
        event.preventDefault();
        clearSelection();
        reset();
      };
      const onReduced = (): void => {
        paused.value = reduced?.matches ?? false;
        if (paused.value && animating) {
          heights.set(targetHeights);
          animating = false;
          updateInstances();
        }
        if (paused.value && replaying) {
          heights.set(targetHeights);
          replaying = false;
          updateInstances();
        }
        resume();
      };
      const onVisibility = (): void => resume();
      const onTheme = (): void => {
        applyColors();
        draw();
      };
      const onLost = (event: Event): void => {
        event.preventDefault();
        if (frame) cancelAnimationFrame(frame);
        host.classList.add('terrain-unavailable');
      };
      const onRestored = (): void => {
        host.classList.remove('terrain-unavailable');
        resume();
      };
      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointercancel', release);
      canvas.addEventListener('pointerleave', onPointerLeave);
      canvas.addEventListener('wheel', onWheel, { passive: false });
      canvas.addEventListener('dblclick', onDoubleClick);
      reduced?.addEventListener('change', onReduced);
      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('portfolio:themechange', onTheme);
      canvas.addEventListener('webglcontextlost', onLost);
      canvas.addEventListener('webglcontextrestored', onRestored);
      cleanup = () => {
        resize.disconnect();
        visibility.disconnect();
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', release);
        canvas.removeEventListener('pointerleave', onPointerLeave);
        canvas.removeEventListener('wheel', onWheel);
        canvas.removeEventListener('dblclick', onDoubleClick);
        reduced?.removeEventListener('change', onReduced);
        document.removeEventListener('visibilitychange', onVisibility);
        window.removeEventListener('portfolio:themechange', onTheme);
        canvas.removeEventListener('webglcontextlost', onLost);
        canvas.removeEventListener('webglcontextrestored', onRestored);
        if (frame) cancelAnimationFrame(frame);
        clearAxes();
        for (const disposable of disposables) disposable.dispose();
        labelRenderer?.domElement.remove();
        renderer?.dispose();
      };
      transitionToView(options.view.value);
      resume();
    } catch {
      failed.value = true;
    }
  }

  onBeforeUnmount(() => {
    disposed = true;
    cleanup?.();
  });

  return { paused, failed, selected, tooltip, toggle, reset, init, handleKey, zoom, replay };
}
