import type * as THREE from 'three';
import type { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import type { Ref } from 'vue';
import type { ActivityDay } from '../core/activityRange';
import {
  buildConstellationLayout,
  CONSTELLATION_MIN_HEIGHT,
  type ConstellationLayout,
  constellationOrbitPoint,
  type ConstellationNode,
} from './constellationModel';
import { moveSelection, type HeightScale, type TerrainCell } from './terrainModel';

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

const CAPACITY = 384;
const DEFAULT_ROTATION_X = 0.34;
const DEFAULT_ROTATION_Y = -0.58;
const GRID_SCALE = 0.9;
const FIT_MARGIN = 0.9;
const MIN_ZOOM = 0.42;
const MAX_ZOOM = 2.25;
const ZOOM_IN_STEP = 0.82;
const ZOOM_OUT_STEP = 1.22;
const CLOSE_LABEL_ZOOM = 0.72;
const REPLAY_DURATION = 4200;
const REPLAY_NODE_RISE = 460;
const VIEW_ROTATIONS: Record<TerrainView, { x: number; y: number }> = {
  iso: { x: DEFAULT_ROTATION_X, y: DEFAULT_ROTATION_Y },
  top: { x: Math.atan2(10, 5.5), y: 0 },
  side: { x: -Math.atan2(4.4, 10), y: 0 },
};

type SceneLabelKind = 'month' | 'scale';

interface SceneLabel {
  object: CSS2DObject;
  kind: SceneLabelKind;
  monthIndex: number;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(t: number): number {
  const c1 = 1.35;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function emptyConstellation(): ConstellationLayout {
  return { cells: [], weeks: 0, max: 0, total: 0, rows: 0, columns: 0, width: 0, depth: 0 };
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
  private nodeMesh: THREE.InstancedMesh | null = null;
  private haloMesh: THREE.InstancedMesh | null = null;
  private completedPath: THREE.Line | null = null;
  private progressHead: THREE.Mesh | null = null;
  private progressHalo: THREE.Mesh | null = null;
  private dummy: THREE.Object3D | null = null;
  private raycaster: THREE.Raycaster | null = null;
  private pointerNdc: THREE.Vector2 | null = null;
  private scratchVector: THREE.Vector3 | null = null;
  private nodeVectorA: THREE.Vector3 | null = null;
  private nodeVectorB: THREE.Vector3 | null = null;
  private marker: THREE.Line | null = null;
  private selectionRing: THREE.Mesh | null = null;
  private frame = 0;
  private visible = true;
  private drag: { x: number; y: number; startX: number; startY: number; pointerType: string } | null = null;
  private activePointers = new Map<number, { x: number; y: number }>();
  private pinch: { distance: number; zoomFactor: number } | null = null;
  private cleanup: (() => void) | null = null;
  private disposed = false;
  private initialized = false;
  private layout: ConstellationLayout = emptyConstellation();
  private selectedIndex = -1;
  private pinnedSelection = false;
  private baseRotationX = DEFAULT_ROTATION_X;
  private baseRotationY = DEFAULT_ROTATION_Y;
  private coreMesh: THREE.Mesh | null = null;
  private coreCluster: THREE.InstancedMesh | null = null;
  private coreGlow: THREE.Sprite | null = null;
  private coreWire: THREE.Mesh | null = null;
  private coreCorona: THREE.Sprite | null = null;
  private starField: THREE.Points | null = null;
  private starFieldNear: THREE.Points | null = null;
  private heights = new Float32Array(CAPACITY);
  private targetHeights = new Float32Array(CAPACITY);
  private startHeights = new Float32Array(CAPACITY);
  private reveals = new Float32Array(CAPACITY);
  private animationStart = 0;
  private animating = false;
  private replaying = false;
  private replayStart = 0;
  private replayFallback = 0;
  private introPlayed = false;
  private motionTime = 0;
  private lastFrameTime = 0;
  private lastLabelUpdate = 0;
  private lineColor: THREE.Color | null = null;
  private accentColor: THREE.Color | null = null;
  private textColor: THREE.Color | null = null;
  private surfaceColor: THREE.Color | null = null;
  private mutedColor: THREE.Color | null = null;
  private bgColor: THREE.Color | null = null;
  private fitCenter: THREE.Vector3 | null = null;
  private fitDirection: THREE.Vector3 | null = null;
  private fitCorners: THREE.Vector3[] = [];
  private fittedDistance = 10;
  private cameraDistance = 10;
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
  private guideObjects: THREE.Object3D[] = [];
  private guideMaterials: THREE.LineBasicMaterial[] = [];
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

  private count(): number {
    return Math.min(this.layout.cells.length, CAPACITY);
  }

  private displayHeight(index: number): number {
    const reveal = easeOutCubic(clamp01(this.reveals[index] ?? 1));
    return Math.max(0.001, (this.heights[index] ?? CONSTELLATION_MIN_HEIGHT) * reveal);
  }

  private writeNodePosition(index: number, height: number, target: THREE.Vector3): void {
    const cell = this.layout.cells[index];
    if (!cell) {
      target.set(0, 0, 0);
      return;
    }
    const angle = cell.angle + cell.angularSpeed * this.motionTime;
    const energyLift = cell.intensity * 0.08 + Math.max(0, height - CONSTELLATION_MIN_HEIGHT) * 0.12;
    const [x, y, z] = constellationOrbitPoint(cell.orbitRadius, angle, cell.rowCenter, cell.tiltX, cell.tiltZ);
    target.set(x, y + energyLift, z);
  }

  private updateMarker(): void {
    if (!this.marker || !this.threeModule || !this.nodeVectorA) return;
    const attribute = this.marker.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (!attribute) return;
    if (this.selectedIndex < 0 || !this.layout.cells[this.selectedIndex]) {
      this.marker.visible = false;
      if (this.selectionRing) this.selectionRing.visible = false;
      attribute.needsUpdate = true;
      return;
    }
    const cell = this.layout.cells[this.selectedIndex];
    this.writeNodePosition(this.selectedIndex, this.displayHeight(this.selectedIndex), this.nodeVectorA);
    const position = this.nodeVectorA;
    attribute.setXYZ(0, position.x * 0.72, position.y * 0.72, position.z * 0.72);
    attribute.setXYZ(1, position.x, position.y, position.z);
    attribute.needsUpdate = true;
    this.marker.visible = true;
    if (this.selectionRing) {
      this.selectionRing.position.copy(position);
      this.selectionRing.rotation.set(cell.tiltX, 0, cell.tiltZ);
      this.selectionRing.scale.set(cell.radius * 2.8, 1, cell.radius * 2.8);
      this.selectionRing.visible = true;
    }
  }

  private updateTooltip(): void {
    const host = this.hostRef.value;
    if (
      !host ||
      !this.cameraRef ||
      !this.terrainGroup ||
      this.selectedIndex < 0 ||
      !this.layout.cells[this.selectedIndex]
    ) {
      this.tooltip.value = null;
      return;
    }
    if (!this.scratchVector) return;
    this.writeNodePosition(this.selectedIndex, this.displayHeight(this.selectedIndex), this.scratchVector);
    this.terrainGroup.localToWorld(this.scratchVector);
    this.scratchVector.project(this.cameraRef);
    this.tooltip.value = {
      x: ((this.scratchVector.x + 1) / 2) * host.clientWidth,
      y: ((1 - this.scratchVector.y) / 2) * host.clientHeight,
    };
  }

  private updateInstances(): void {
    if (!this.nodeMesh || !this.haloMesh || !this.dummy) return;
    const count = this.count();
    this.nodeMesh.count = count;
    this.haloMesh.count = count;

    for (let i = 0; i < count; i++) {
      const cell = this.layout.cells[i];
      const reveal = clamp01(this.reveals[i] ?? 1);
      const importance = 0.88 + Math.sqrt(cell.intensity) * 0.28;
      let nodeScale = Math.max(0, cell.radius * importance * easeOutBack(reveal));
      if (i === this.selectedIndex) nodeScale *= 1.32;

      this.dummy.rotation.set(0, 0, 0);
      this.writeNodePosition(i, this.displayHeight(i), this.dummy.position);
      this.dummy.scale.set(nodeScale, nodeScale, nodeScale);
      this.dummy.updateMatrix();
      this.nodeMesh.setMatrixAt(i, this.dummy.matrix);

      const haloScale = nodeScale * (1.22 + cell.intensity * 0.42);
      this.dummy.scale.set(haloScale, haloScale, haloScale);
      this.dummy.updateMatrix();
      this.haloMesh.setMatrixAt(i, this.dummy.matrix);
    }

    this.nodeMesh.instanceMatrix.needsUpdate = true;
    this.haloMesh.instanceMatrix.needsUpdate = true;

    this.updateMarker();
    this.updateTooltip();
  }

  private applyColors(): void {
    if (
      !this.nodeMesh ||
      !this.haloMesh ||
      !this.lineColor ||
      !this.accentColor ||
      !this.textColor ||
      !this.surfaceColor ||
      !this.mutedColor ||
      !this.bgColor
    )
      return;
    const styles = getComputedStyle(document.documentElement);
    this.lineColor.set(styles.getPropertyValue('--line').trim() || '#30332b');
    this.accentColor.set(styles.getPropertyValue('--accent').trim() || '#d0ff71');
    this.textColor.set(styles.getPropertyValue('--text').trim() || '#f3f4ec');
    this.surfaceColor.set(styles.getPropertyValue('--surface').trim() || '#171916');
    this.mutedColor.set(styles.getPropertyValue('--muted').trim() || '#a2a69b');
    this.bgColor.set(styles.getPropertyValue('--bg').trim() || '#10110f');

    const line = this.lineColor;
    const accent = this.accentColor;
    const text = this.textColor;
    const surface = this.surfaceColor;
    const muted = this.mutedColor;
    const bg = this.bgColor;

    for (let i = 0; i < this.count(); i++) {
      const cell = this.layout.cells[i];
      const ratio = cell.intensity;
      const brightness = Math.sqrt(ratio);
      const color =
        cell.count === 0
          ? muted.clone().lerp(bg, 0.7)
          : line
              .clone()
              .lerp(accent, 0.28 + brightness * 0.6)
              .lerp(text, brightness * 0.16);
      const haloColor = accent
        .clone()
        .lerp(text, 0.18)
        .lerp(bg, cell.count === 0 ? 0.68 : 0);

      if (this.selectedIndex >= 0) {
        if (i === this.selectedIndex) {
          color.lerp(text, 0.58);
          haloColor.set(text);
        } else {
          color.lerp(bg, 0.48);
          haloColor.lerp(bg, 0.58);
        }
      }

      this.nodeMesh.setColorAt(i, color);
      this.haloMesh.setColorAt(i, haloColor);
    }

    if (this.nodeMesh.instanceColor) this.nodeMesh.instanceColor.needsUpdate = true;
    if (this.haloMesh.instanceColor) this.haloMesh.instanceColor.needsUpdate = true;

    for (const material of this.guideMaterials) {
      const ringIndex = typeof material.userData.ringIndex === 'number' ? material.userData.ringIndex : 0;
      const depth = (ringIndex % 5) / 4;
      material.color.copy(
        line
          .clone()
          .lerp(accent, 0.22 + depth * 0.16)
          .lerp(text, 0.05),
      );
    }
    if (this.coreMesh) {
      const material = this.coreMesh.material as THREE.MeshStandardMaterial;
      material.color.copy(surface.clone().lerp(accent, 0.38).lerp(text, 0.08));
      material.emissive.copy(accent.clone().lerp(bg, 0.28));
      material.emissiveIntensity = 0.72;
    }
    if (this.coreCluster) {
      const material = this.coreCluster.material as THREE.MeshStandardMaterial;
      material.emissive.copy(accent.clone().lerp(bg, 0.5));
      material.emissiveIntensity = 0.24;
      for (let i = 0; i < this.coreCluster.count; i++) {
        const particleColor =
          i % 3 === 0
            ? text.clone().lerp(accent, 0.24)
            : i % 3 === 1
              ? accent.clone().lerp(text, 0.18)
              : muted.clone().lerp(accent, 0.46).lerp(text, 0.12);
        this.coreCluster.setColorAt(i, particleColor);
      }
      if (this.coreCluster.instanceColor) this.coreCluster.instanceColor.needsUpdate = true;
    }
    if (this.coreGlow) (this.coreGlow.material as THREE.SpriteMaterial).color.copy(accent.clone().lerp(text, 0.32));
    if (this.coreCorona) (this.coreCorona.material as THREE.SpriteMaterial).color.copy(accent.clone().lerp(bg, 0.12));
    if (this.coreWire) (this.coreWire.material as THREE.MeshBasicMaterial).color.copy(accent.clone().lerp(text, 0.18));
    if (this.starField) (this.starField.material as THREE.PointsMaterial).color.copy(muted.clone().lerp(text, 0.42));
    if (this.starFieldNear)
      (this.starFieldNear.material as THREE.PointsMaterial).color.copy(accent.clone().lerp(text, 0.42));
    if (this.completedPath) (this.completedPath.material as THREE.LineBasicMaterial).color.setRGB(1, 1, 1);
    if (this.progressHead)
      (this.progressHead.material as THREE.MeshBasicMaterial).color.copy(accent.clone().lerp(text, 0.12));
    if (this.progressHalo) (this.progressHalo.material as THREE.MeshBasicMaterial).color.copy(accent);
    if (this.marker) (this.marker.material as THREE.LineBasicMaterial).color.copy(text);
    if (this.selectionRing) (this.selectionRing.material as THREE.MeshBasicMaterial).color.copy(accent);
  }

  private clearGuides(): void {
    if (this.terrainGroup) for (const object of this.guideObjects) this.terrainGroup.remove(object);
    for (const object of this.guideObjects) {
      object.traverse((child) => {
        const line = child as THREE.Line;
        line.geometry?.dispose();
        const material = line.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(material)) for (const item of material) item.dispose();
        else material?.dispose();
      });
    }
    this.guideObjects = [];
    this.guideMaterials = [];
    if (this.terrainGroup) for (const label of this.labelObjects) this.terrainGroup.remove(label.object);
    for (const label of this.labelObjects) label.object.element.remove();
    this.labelObjects = [];
  }

  private addGuideSegments(points: THREE.Vector3[], opacity: number, ringIndex = 0): void {
    if (!this.threeModule || !this.terrainGroup) return;
    const geometry = new this.threeModule.BufferGeometry().setFromPoints(points);
    const material = new this.threeModule.LineBasicMaterial({ transparent: true, opacity });
    material.userData.ringIndex = ringIndex;
    const line = new this.threeModule.LineSegments(geometry, material);
    this.terrainGroup.add(line);
    this.guideObjects.push(line);
    this.guideMaterials.push(material);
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
    this.lastLabelUpdate = performance.now();
    const host = this.hostRef.value;
    if (!host || !this.cameraRef || !this.terrainGroup || !this.scratchVector) return;
    const fadeCloseLabels = this.zoomFactor <= CLOSE_LABEL_ZOOM;
    const monthLabels: {
      label: SceneLabel;
      center: number;
      centerY: number;
      left: number;
      right: number;
      top: number;
      bottom: number;
    }[] = [];

    this.terrainGroup.updateMatrixWorld(true);
    for (const label of this.labelObjects) {
      const element = label.object.element;
      if (label.kind === 'scale') element.style.opacity = fadeCloseLabels ? '0' : '';
      if (label.kind !== 'month') continue;
      label.object.getWorldPosition(this.scratchVector);
      this.scratchVector.project(this.cameraRef);
      const center = ((this.scratchVector.x + 1) / 2) * host.clientWidth;
      const width = element.getBoundingClientRect().width || element.offsetWidth || 34;
      const height = element.getBoundingClientRect().height || element.offsetHeight || 18;
      const centerY = ((1 - this.scratchVector.y) / 2) * host.clientHeight;
      monthLabels.push({
        label,
        center,
        centerY,
        left: center - width / 2,
        right: center + width / 2,
        top: centerY - height / 2,
        bottom: centerY + height / 2,
      });
    }

    if (!monthLabels.length) return;
    const gap = host.clientWidth < 500 ? 34 : 26;
    const overlaps = (a: (typeof monthLabels)[number], b: (typeof monthLabels)[number]): boolean =>
      (Math.abs(a.center - b.center) < gap && Math.abs(a.centerY - b.centerY) < 24) ||
      (a.left < b.right + 8 && b.left < a.right + 8 && a.top < b.bottom + 5 && b.top < a.bottom + 5);
    const kept: typeof monthLabels = [];
    for (const item of monthLabels) {
      const visible = !kept.some((other) => overlaps(item, other));
      item.label.object.element.style.visibility = visible ? '' : 'hidden';
      if (visible) kept.push(item);
    }
  }

  private rebuildGuides(): void {
    const three = this.threeModule;
    if (!three || !this.initialized) return;
    this.clearGuides();
    if (!this.layout.cells.length) {
      this.draw();
      return;
    }

    const monthFormatter = new Intl.DateTimeFormat(String(this.options.locale.value), {
      month: 'short',
      timeZone: 'UTC',
    });
    const rings = new Map<number, ConstellationNode[]>();
    for (const cell of this.layout.cells) {
      const ring = rings.get(cell.row) ?? [];
      ring.push(cell);
      rings.set(cell.row, ring);
    }

    for (const [ringIndex, cells] of [...rings.entries()].sort((a, b) => a[0] - b[0])) {
      const first = cells[0];
      const radius = first.orbitRadius;
      const points: THREE.Vector3[] = [];
      const segments = 72;
      for (let step = 0; step < segments; step++) {
        const a = (step / segments) * Math.PI * 2;
        const b = ((step + 1) / segments) * Math.PI * 2;
        const start = constellationOrbitPoint(radius, a, first.rowCenter, first.tiltX, first.tiltZ);
        const end = constellationOrbitPoint(radius, b, first.rowCenter, first.tiltX, first.tiltZ);
        points.push(new three.Vector3(...start), new three.Vector3(...end));
      }
      this.addGuideSegments(points, ringIndex % 3 === 0 ? 0.26 : 0.16, ringIndex);
      const [labelX, labelY, labelZ] = constellationOrbitPoint(
        radius + 0.2,
        ringIndex * 1.07 + (ringIndex % 2 === 0 ? 0.12 : Math.PI),
        first.rowCenter,
        first.tiltX,
        first.tiltZ,
      );
      this.addLabel(
        monthFormatter.format(new Date(first.date + 'T12:00:00Z')),
        labelX,
        labelY,
        labelZ,
        'terrain-axis-label terrain-month-label',
        'month',
        ringIndex,
      );
    }
    this.applyColors();
    this.draw();
    this.updateAdaptiveLabels();
  }

  private setSelected(index: number, pinned: boolean): void {
    this.selectedIndex = index >= 0 && index < this.count() ? index : -1;
    this.pinnedSelection = pinned && this.selectedIndex >= 0;
    this.selected.value = this.selectedIndex >= 0 ? this.layout.cells[this.selectedIndex] : null;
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

  private finishAnimations(): void {
    if (this.replayFallback) {
      window.clearTimeout(this.replayFallback);
      this.replayFallback = 0;
    }
    this.heights.set(this.targetHeights);
    this.reveals.fill(1);
    this.animating = false;
    this.replaying = false;
    if (this.progressHead) this.progressHead.visible = false;
    if (this.progressHalo) this.progressHalo.visible = false;
    if (this.completedPath) this.completedPath.geometry.setDrawRange(0, 0);
    this.updateInstances();
  }

  private startReplay(): void {
    if (!this.layout.cells.length) return;
    this.animating = false;
    this.heights.set(this.targetHeights);
    this.reveals.fill(0);
    this.replayStart = performance.now() + 120;
    this.replaying = true;
    if (this.progressHead) this.progressHead.visible = false;
    if (this.progressHalo) this.progressHalo.visible = false;
    if (this.completedPath) this.completedPath.geometry.setDrawRange(0, 0);
    this.updateInstances();
    this.applyColors();
    this.resume();
    if (this.replayFallback) window.clearTimeout(this.replayFallback);
    this.replayFallback = window.setTimeout(() => {
      if (this.replaying) {
        this.finishAnimations();
        this.applyColors();
        this.draw();
      }
    }, REPLAY_DURATION + 800);
  }

  private rebuildTerrain(animate = true): void {
    const previous = this.heights.slice();
    const previousCount = this.count();
    this.replaying = false;
    if (this.progressHead) this.progressHead.visible = false;
    if (this.progressHalo) this.progressHalo.visible = false;
    if (this.completedPath) this.completedPath.geometry.setDrawRange(0, 0);
    this.layout = buildConstellationLayout(this.days.value ?? [], this.options.scale.value);
    const count = this.count();
    const shouldPlayIntro = !this.introPlayed && count > 0;
    if (shouldPlayIntro) this.introPlayed = true;
    this.clearSelection();
    this.targetHeights.fill(0);
    this.startHeights.fill(0);
    this.heights.fill(0);
    this.reveals.fill(1);
    for (let i = 0; i < count; i++) {
      this.targetHeights[i] = this.layout.cells[i].height;
      this.startHeights[i] = i < previousCount ? previous[i] : CONSTELLATION_MIN_HEIGHT;
      this.heights[i] = this.startHeights[i];
    }
    this.updateFitGeometry(this.baseRotationX, this.baseRotationY);
    this.fitCamera(this.hostWidth, this.hostHeight);
    this.rebuildGuides();
    if (!animate || this.paused.value || this.reduced?.matches) {
      this.finishAnimations();
      this.applyColors();
      this.draw();
      this.updateAdaptiveLabels();
      return;
    }
    if (shouldPlayIntro) {
      this.startReplay();
      return;
    }
    this.animationStart = performance.now();
    this.animating = true;
    this.updateInstances();
    this.applyColors();
    this.resume();
  }

  private updateFitGeometry(rotationX: number, rotationY: number): void {
    if (!this.threeModule || !this.fitCenter) return;
    const rotation = new this.threeModule.Euler(rotationX, rotationY, 0);
    this.fitCorners = [];
    this.fitCenter.set(0, 0, 0);
    const rings = new Map<number, ConstellationNode>();
    for (const cell of this.layout.cells) if (!rings.has(cell.row)) rings.set(cell.row, cell);
    const steps = 16;
    for (const ring of rings.values()) {
      for (let step = 0; step < steps; step++) {
        const angle = (step / steps) * Math.PI * 2;
        const [x, y, z] = constellationOrbitPoint(
          ring.orbitRadius + 0.3,
          angle,
          ring.rowCenter,
          ring.tiltX,
          ring.tiltZ,
        );
        this.fitCorners.push(new this.threeModule.Vector3(x * GRID_SCALE, y, z * GRID_SCALE).applyEuler(rotation));
      }
    }
    if (!this.fitCorners.length) {
      for (const x of [-1.2, 1.2]) {
        for (const y of [-1.2, 1.2]) {
          for (const z of [-1.2, 1.2]) {
            this.fitCorners.push(new this.threeModule.Vector3(x, y, z).applyEuler(rotation));
          }
        }
      }
    }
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
    const originalPosition = camera.position.clone();
    const originalQuaternion = camera.quaternion.clone();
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
    const margin = this.options.view.value === 'side' ? 0.88 : FIT_MARGIN;
    const fits = (distance: number): boolean => {
      const extent = measure(distance);
      return extent.x <= margin && extent.y <= margin;
    };
    let low = 3;
    let high = 18;
    while (!fits(high) && high < 120) high *= 1.5;
    for (let i = 0; i < 30; i++) {
      const middle = (low + high) / 2;
      if (fits(middle)) high = middle;
      else low = middle;
    }
    camera.position.copy(originalPosition);
    camera.quaternion.copy(originalQuaternion);
    camera.updateMatrixWorld(true);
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

  private updateProgressHead(normalized: number, now: number): void {
    if (!this.progressHead || !this.progressHalo || !this.nodeVectorA || !this.nodeVectorB) return;
    const count = this.count();
    if (!count) return;
    const position = clamp01(normalized) * Math.max(0, count - 1);
    const index = Math.min(count - 1, Math.floor(position));
    const next = Math.min(count - 1, index + 1);
    const amount = position - index;
    const heightAt = (nodeIndex: number): number =>
      this.targetHeights[nodeIndex] ?? this.layout.cells[nodeIndex]?.height ?? CONSTELLATION_MIN_HEIGHT;
    this.writeNodePosition(index, heightAt(index), this.nodeVectorA);
    this.writeNodePosition(next, heightAt(next), this.nodeVectorB);
    const ax = this.nodeVectorA.x;
    const ay = this.nodeVectorA.y;
    const az = this.nodeVectorA.z;
    const x = ax + (this.nodeVectorB.x - ax) * amount;
    const y = ay + (this.nodeVectorB.y - ay) * amount;
    const z = az + (this.nodeVectorB.z - az) * amount;

    if (this.completedPath) {
      const attribute = this.completedPath.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
      if (attribute) {
        const colorAttribute = this.completedPath.geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
        const trail = 30;
        const row = this.layout.cells[index].row;
        let first = index;
        while (first > 0 && this.layout.cells[first - 1].row === row && index - first + 1 < trail) first--;
        let written = 0;
        const total = Math.max(1, index - first + 1);
        for (let k = first; k <= index; k++) {
          const brightness = Math.pow((k - first + 1) / total, 1.65);
          this.writeNodePosition(k, heightAt(k), this.nodeVectorA);
          attribute.setXYZ(written, this.nodeVectorA.x, this.nodeVectorA.y, this.nodeVectorA.z);
          if (colorAttribute && this.accentColor) {
            colorAttribute.setXYZ(
              written,
              this.accentColor.r * brightness,
              this.accentColor.g * brightness,
              this.accentColor.b * brightness,
            );
          }
          written++;
        }
        attribute.setXYZ(written, x, y, z);
        if (colorAttribute && this.accentColor) {
          colorAttribute.setXYZ(written, this.accentColor.r, this.accentColor.g, this.accentColor.b);
          colorAttribute.needsUpdate = true;
        }
        written++;
        attribute.needsUpdate = true;
        this.completedPath.geometry.setDrawRange(0, written);
      }
    }

    const pulse = 0.92 + Math.sin(now * 0.012) * 0.1;
    this.progressHead.position.set(x, y, z);
    this.progressHead.scale.setScalar(0.076 * pulse);
    this.progressHead.visible = true;
    this.progressHalo.position.set(x, y, z);
    this.progressHalo.scale.setScalar(0.23 * pulse);
    this.progressHalo.visible = true;
  }

  private updateIdleProgressHead(now: number): void {
    if (!this.progressHead || !this.progressHalo || !this.nodeVectorA) return;
    const index = this.count() - 1;
    if (index < 0) return;
    this.writeNodePosition(
      index,
      this.targetHeights[index] ?? this.layout.cells[index]?.height ?? CONSTELLATION_MIN_HEIGHT,
      this.nodeVectorA,
    );
    const pulse = 0.9 + Math.sin(now * 0.004) * 0.12;
    this.progressHead.position.copy(this.nodeVectorA);
    this.progressHead.scale.setScalar(0.038 * pulse);
    this.progressHalo.position.copy(this.nodeVectorA);
    this.progressHalo.scale.setScalar(0.095 * pulse);
  }

  private tick(now: number): void {
    this.frame = 0;
    if (!this.terrainGroup) return;
    if (this.paused.value || !this.visible || document.hidden) {
      this.lastFrameTime = now;
      return;
    }

    const delta = this.lastFrameTime ? Math.min(80, Math.max(0, now - this.lastFrameTime)) : 16.7;
    this.lastFrameTime = now;
    this.motionTime += delta;
    let changed = true;

    if (this.coreMesh && this.coreGlow) {
      this.coreWire?.rotation.set(0.28, -this.motionTime * 0.00018, 0.12);
      const pulse = 1 + Math.sin(now * 0.0018) * 0.018;
      this.coreMesh.rotation.y = this.motionTime * 0.00024;
      this.coreMesh.scale.setScalar(pulse);
      this.coreCluster?.rotation.set(Math.sin(this.motionTime * 0.00021) * 0.16, -this.motionTime * 0.00032, 0);
      this.coreGlow.scale.setScalar(0.72 + Math.sin(now * 0.0018 + 0.8) * 0.035);
      this.coreCorona?.scale.setScalar(1.08 + Math.sin(now * 0.0013 + 1.4) * 0.06);
    }
    if (this.starField) this.starField.rotation.y = now * 0.000012;
    if (this.starFieldNear) this.starFieldNear.rotation.y = -now * 0.00002;

    if (this.animating) {
      const progress = Math.min(1, (now - this.animationStart) / 700);
      const eased = easeOutCubic(progress);
      for (let i = 0; i < this.count(); i++) {
        this.heights[i] = this.startHeights[i] + (this.targetHeights[i] - this.startHeights[i]) * eased;
      }
      if (progress >= 1) {
        this.heights.set(this.targetHeights);
        this.animating = false;
      }
    }

    let replayElapsed = 0;
    let replayComplete = false;
    if (this.replaying) {
      const count = this.count();
      replayElapsed = now - this.replayStart;
      replayComplete = replayElapsed >= REPLAY_DURATION;
      for (let i = 0; i < count; i++) {
        const start = count <= 1 ? 0 : (i / (count - 1)) * (REPLAY_DURATION - REPLAY_NODE_RISE);
        const progress = clamp01((replayElapsed - start) / REPLAY_NODE_RISE);
        if (progress < 1) replayComplete = false;
        this.reveals[i] = progress;
        this.heights[i] = this.targetHeights[i];
      }
    }

    this.updateInstances();

    if (this.replaying) {
      if (replayElapsed >= 0) this.updateProgressHead(replayElapsed / REPLAY_DURATION, now);
      if (replayComplete) {
        this.reveals.fill(1);
        this.heights.set(this.targetHeights);
        this.replaying = false;
        if (this.progressHead) this.progressHead.visible = true;
        if (this.progressHalo) this.progressHalo.visible = true;
        if (this.completedPath) this.completedPath.geometry.setDrawRange(0, 0);
      }
    }

    if (!this.replaying && this.progressHead?.visible) {
      this.updateIdleProgressHead(now);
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
      this.terrainGroup.rotation.y = this.baseRotationY + Math.sin(now * 0.00042) * 0.028;
      changed = true;
    }
    if (changed) this.updateTooltip();
    this.draw();
    if (now - this.lastLabelUpdate > 120) this.updateAdaptiveLabels();
    this.frame = requestAnimationFrame((time) => this.tick(time));
  }

  private resume(): void {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    if (!this.paused.value && this.visible && !document.hidden && this.initialized) {
      this.lastFrameTime = performance.now();
      this.frame = requestAnimationFrame((time) => this.tick(time));
    } else {
      this.draw();
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        this.draw();
      });
    }
  }

  toggle(): void {
    this.paused.value = !this.paused.value;
    if (this.paused.value && (this.animating || this.replaying)) this.finishAnimations();
    this.resume();
  }

  reset(): void {
    this.zoomFactor = 1;
    this.options.view.value = 'iso';
    this.clearSelection();
    this.transitionToView('iso');
    this.updateAdaptiveLabels();
  }

  private zoomTo(nextZoom: number): void {
    if (!this.initialized || !Number.isFinite(nextZoom) || nextZoom <= 0) return;
    this.zoomFactor = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom));
    const to = this.fittedDistance * this.zoomFactor;
    if (this.reduced?.matches || this.paused.value || !this.visible || document.hidden) {
      this.zoomTween = null;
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

  zoom(delta: number): void {
    if (!Number.isFinite(delta) || delta <= 0) return;
    this.zoomTo(this.zoomFactor * delta);
  }

  replay(): void {
    if (!this.initialized || !this.layout.cells.length) return;
    this.paused.value = false;
    this.startReplay();
  }

  private pick(clientX: number, clientY: number): number {
    const canvas = this.canvasRef.value;
    if (!canvas || !this.cameraRef || !this.nodeMesh || !this.raycaster || !this.pointerNdc || !this.nodeMesh.count)
      return -1;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return -1;
    this.pointerNdc.set(((clientX - rect.left) / rect.width) * 2 - 1, -(((clientY - rect.top) / rect.height) * 2 - 1));
    this.raycaster.setFromCamera(this.pointerNdc, this.cameraRef);
    const objects = [this.nodeMesh, this.haloMesh].filter(Boolean) as THREE.InstancedMesh[];
    const hit = this.raycaster.intersectObjects(objects, false)[0];
    return typeof hit?.instanceId === 'number' && hit.instanceId < this.count() ? hit.instanceId : -1;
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
      this.zoom(ZOOM_IN_STEP);
      return;
    }
    if (event.key === '-' || event.key === '_') {
      event.preventDefault();
      this.zoom(ZOOM_OUT_STEP);
      return;
    }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    this.setSelected(moveSelection(this.layout, this.selectedIndex, event.key), true);
  }

  dataChanged(): void {
    if (this.initialized) this.rebuildTerrain(true);
  }

  scaleChanged(): void {
    if (this.initialized) this.rebuildTerrain(true);
  }

  viewChanged(next: TerrainView): void {
    this.transitionToView(next);
    if (this.initialized) this.rebuildGuides();
  }

  labelsChanged(): void {
    if (this.initialized) {
      this.rebuildGuides();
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
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
      this.labelRenderer = new css2d.CSS2DRenderer();
      this.labelRenderer.domElement.className = 'terrain-label-layer';
      host.appendChild(this.labelRenderer.domElement);
      this.labelObjectCtor = css2d.CSS2DObject;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 80);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x253247, 2.05));
      const key = new THREE.DirectionalLight(0xffffff, 2.8);
      key.position.set(4, 7, 6);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.left = -5;
      key.shadow.camera.right = 5;
      key.shadow.camera.top = 5;
      key.shadow.camera.bottom = -5;
      key.shadow.camera.near = 0.5;
      key.shadow.camera.far = 20;
      scene.add(key);
      const rim = new THREE.DirectionalLight(0x8fb5ff, 1.35);
      rim.position.set(-4, 3.5, -4);
      scene.add(rim);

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
      this.nodeVectorA = new THREE.Vector3();
      this.nodeVectorB = new THREE.Vector3();
      this.fitDirection = new THREE.Vector3(0, 4.1, 10).normalize();
      this.fitCenter = new THREE.Vector3();
      this.lineColor = new THREE.Color();
      this.accentColor = new THREE.Color();
      this.textColor = new THREE.Color();
      this.surfaceColor = new THREE.Color();
      this.mutedColor = new THREE.Color();
      this.bgColor = new THREE.Color();

      const nodeGeometry = new THREE.SphereGeometry(1, 12, 8);
      const nodeMaterial = new THREE.MeshBasicMaterial();
      nodeMaterial.toneMapped = false;
      this.nodeMesh = new THREE.InstancedMesh(nodeGeometry, nodeMaterial, CAPACITY);
      this.nodeMesh.count = 0;
      this.nodeMesh.frustumCulled = false;
      this.nodeMesh.castShadow = true;
      this.nodeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.nodeMesh.renderOrder = 3;
      this.terrainGroup.add(this.nodeMesh);

      const haloGeometry = new THREE.SphereGeometry(1, 12, 8);
      const haloMaterial = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0.085,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      haloMaterial.toneMapped = false;
      this.haloMesh = new THREE.InstancedMesh(haloGeometry, haloMaterial, CAPACITY);
      this.haloMesh.count = 0;
      this.haloMesh.frustumCulled = false;
      this.haloMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.haloMesh.renderOrder = 4;
      this.terrainGroup.add(this.haloMesh);

      const coreGeometry = new THREE.SphereGeometry(0.2, 40, 24);
      const coreMaterial = new THREE.MeshStandardMaterial({
        roughness: 0.24,
        metalness: 0.06,
        transparent: true,
        opacity: 0.68,
      });
      this.coreMesh = new THREE.Mesh(coreGeometry, coreMaterial);
      this.coreMesh.renderOrder = 0;
      this.terrainGroup.add(this.coreMesh);

      const coreClusterGeometry = new THREE.SphereGeometry(1, 14, 10);
      const coreClusterMaterial = new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0.08 });
      this.coreCluster = new THREE.InstancedMesh(coreClusterGeometry, coreClusterMaterial, 7);
      const nucleons = [
        [0, 0.006, 0, 0.074],
        [0.071, 0.037, 0.018, 0.058],
        [-0.067, 0.041, -0.018, 0.061],
        [0.024, -0.066, 0.052, 0.057],
        [-0.029, -0.061, -0.052, 0.059],
        [0.012, 0.071, -0.055, 0.055],
        [-0.018, -0.004, 0.074, 0.056],
      ];
      const nucleonDummy = new THREE.Object3D();
      const white = new THREE.Color(1, 1, 1);
      nucleons.forEach(([x, y, z, scale], index) => {
        nucleonDummy.position.set(x, y, z);
        nucleonDummy.scale.setScalar(scale);
        nucleonDummy.updateMatrix();
        this.coreCluster?.setMatrixAt(index, nucleonDummy.matrix);
        this.coreCluster?.setColorAt(index, white);
      });
      this.coreCluster.renderOrder = 2;
      this.terrainGroup.add(this.coreCluster);

      const glowCanvas = document.createElement('canvas');
      glowCanvas.width = 128;
      glowCanvas.height = 128;
      const glowContext = glowCanvas.getContext('2d');
      if (glowContext) {
        const gradient = glowContext.createRadialGradient(64, 64, 0, 64, 64, 64);
        gradient.addColorStop(0, 'rgba(255,255,255,0.95)');
        gradient.addColorStop(0.24, 'rgba(255,255,255,0.42)');
        gradient.addColorStop(0.58, 'rgba(255,255,255,0.12)');
        gradient.addColorStop(1, 'rgba(255,255,255,0)');
        glowContext.fillStyle = gradient;
        glowContext.fillRect(0, 0, 128, 128);
      }
      const glowTexture = new THREE.CanvasTexture(glowCanvas);
      const coreGlowMaterial = new THREE.SpriteMaterial({
        map: glowTexture,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      });
      coreGlowMaterial.toneMapped = false;
      this.coreGlow = new THREE.Sprite(coreGlowMaterial);
      this.coreGlow.scale.setScalar(0.72);
      this.coreGlow.renderOrder = 1;
      this.terrainGroup.add(this.coreGlow);

      const coreCoronaMaterial = new THREE.SpriteMaterial({
        map: glowTexture,
        transparent: true,
        opacity: 0.17,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      });
      coreCoronaMaterial.toneMapped = false;
      this.coreCorona = new THREE.Sprite(coreCoronaMaterial);
      this.coreCorona.scale.setScalar(1.08);
      this.coreCorona.renderOrder = 1;
      this.terrainGroup.add(this.coreCorona);

      const coreWireGeometry = new THREE.SphereGeometry(0.235, 18, 12);
      const coreWireMaterial = new THREE.MeshBasicMaterial({
        wireframe: true,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      });
      this.coreWire = new THREE.Mesh(coreWireGeometry, coreWireMaterial);
      this.coreWire.renderOrder = 2;
      this.terrainGroup.add(this.coreWire);

      const seeded = (seed: number): number => {
        const value = Math.sin(seed) * 43758.5453123;
        return value - Math.floor(value);
      };
      const createStarLayer = (
        count: number,
        minimumRadius: number,
        radiusSpread: number,
        size: number,
        opacity: number,
        flatten: number,
        seedOffset: number,
      ): { points: THREE.Points; geometry: THREE.BufferGeometry; material: THREE.PointsMaterial } => {
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
          const a = seeded((i + 1) * 12.9898 + seedOffset);
          const b = seeded((i + 1) * 78.233 + seedOffset * 1.7);
          const c = seeded((i + 1) * 39.425 + seedOffset * 2.3);
          const theta = a * Math.PI * 2;
          const phi = Math.acos(b * 2 - 1);
          const radius = minimumRadius + c * radiusSpread;
          positions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
          positions[i * 3 + 1] = Math.cos(phi) * radius * flatten;
          positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const material = new THREE.PointsMaterial({
          size,
          sizeAttenuation: true,
          transparent: true,
          opacity,
          depthWrite: false,
        });
        material.toneMapped = false;
        const points = new THREE.Points(geometry, material);
        points.renderOrder = -1;
        scene.add(points);
        return { points, geometry, material };
      };
      const farStars = createStarLayer(340, 4.2, 2.7, 0.022, 0.52, 0.86, 3.1);
      const nearStars = createStarLayer(120, 2.9, 1.55, 0.04, 0.72, 0.78, 17.9);
      this.starField = farStars.points;
      this.starFieldNear = nearStars.points;

      const completedGeometry = new THREE.BufferGeometry();
      completedGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CAPACITY * 3), 3));
      completedGeometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(CAPACITY * 3), 3));
      completedGeometry.setDrawRange(0, 0);
      const completedMaterial = new THREE.LineBasicMaterial({
        transparent: true,
        opacity: 0.38,
        vertexColors: true,
        blending: THREE.AdditiveBlending,
      });
      completedMaterial.toneMapped = false;
      this.completedPath = new THREE.Line(completedGeometry, completedMaterial);
      this.completedPath.renderOrder = 2;
      this.terrainGroup.add(this.completedPath);

      const progressGeometry = new THREE.SphereGeometry(1, 12, 8);
      const progressMaterial = new THREE.MeshBasicMaterial();
      progressMaterial.toneMapped = false;
      this.progressHead = new THREE.Mesh(progressGeometry, progressMaterial);
      this.progressHead.visible = false;
      this.progressHead.renderOrder = 5;
      this.terrainGroup.add(this.progressHead);

      const progressHaloGeometry = new THREE.SphereGeometry(1, 12, 8);
      const progressHaloMaterial = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      progressHaloMaterial.toneMapped = false;
      this.progressHalo = new THREE.Mesh(progressHaloGeometry, progressHaloMaterial);
      this.progressHalo.visible = false;
      this.progressHalo.renderOrder = 5;
      this.terrainGroup.add(this.progressHalo);

      const markerGeometry = new THREE.BufferGeometry();
      markerGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const markerMaterial = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.95 });
      this.marker = new THREE.Line(markerGeometry, markerMaterial);
      this.marker.visible = false;
      this.terrainGroup.add(this.marker);

      const ringGeometry = new THREE.RingGeometry(0.74, 1, 36);
      ringGeometry.rotateX(-Math.PI / 2);
      const ringMaterial = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.selectionRing = new THREE.Mesh(ringGeometry, ringMaterial);
      this.selectionRing.visible = false;
      this.terrainGroup.add(this.selectionRing);

      this.disposables = [
        nodeGeometry,
        nodeMaterial,
        haloGeometry,
        haloMaterial,
        coreGeometry,
        coreMaterial,
        coreClusterGeometry,
        coreClusterMaterial,
        glowTexture,
        coreGlowMaterial,
        coreCoronaMaterial,
        coreWireGeometry,
        coreWireMaterial,
        farStars.geometry,
        farStars.material,
        nearStars.geometry,
        nearStars.material,
        completedGeometry,
        completedMaterial,
        progressGeometry,
        progressMaterial,
        progressHaloGeometry,
        progressHaloMaterial,
        markerGeometry,
        markerMaterial,
        ringGeometry,
        ringMaterial,
      ];

      this.initialized = true;
      this.heights = new Float32Array(CAPACITY);
      this.targetHeights = new Float32Array(CAPACITY);
      this.startHeights = new Float32Array(CAPACITY);
      this.reveals = new Float32Array(CAPACITY);
      this.reveals.fill(1);
      this.updateFitGeometry(this.baseRotationX, this.baseRotationY);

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
      this.rebuildTerrain(true);

      const visibility = new IntersectionObserver((entries) => {
        this.visible = entries[0].isIntersecting;
        this.resume();
      });
      visibility.observe(canvas);

      const pinchDistance = (): number => {
        const points = [...this.activePointers.values()];
        if (points.length < 2) return 0;
        return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      };
      const onPointerDown = (event: PointerEvent): void => {
        this.activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        canvas.setPointerCapture(event.pointerId);
        if (this.activePointers.size >= 2) {
          this.drag = null;
          this.pinch = { distance: pinchDistance(), zoomFactor: this.zoomFactor };
          return;
        }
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
      };
      const onPointerMove = (event: PointerEvent): void => {
        if (this.activePointers.has(event.pointerId))
          this.activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (this.pinch && this.activePointers.size >= 2) {
          const distance = pinchDistance();
          if (distance > 0 && this.pinch.distance > 0) {
            event.preventDefault();
            this.zoomTo(this.pinch.zoomFactor * (this.pinch.distance / distance));
          }
          return;
        }
        if (this.drag) {
          if (this.drag.pointerType !== 'touch' && this.terrainGroup) {
            this.baseRotationY += (event.clientX - this.drag.x) * 0.008;
            this.baseRotationX = Math.max(
              -0.62,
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
        const wasPinching = Boolean(this.pinch);
        this.activePointers.delete(event.pointerId);
        if (this.activePointers.size < 2) this.pinch = null;
        if (!this.drag || wasPinching) {
          this.drag = null;
          return;
        }
        const movement = Math.hypot(event.clientX - this.drag.startX, event.clientY - this.drag.startY);
        const wasTap = movement < 4;
        this.drag = null;
        if (wasTap) {
          const hit = this.pick(event.clientX, event.clientY);
          if (hit >= 0) this.setSelected(hit, true);
          else this.clearSelection();
        }
      };
      const release = (event: PointerEvent): void => {
        this.activePointers.delete(event.pointerId);
        if (this.activePointers.size < 2) this.pinch = null;
        this.drag = null;
      };
      const onPointerLeave = (): void => {
        if (!this.pinnedSelection && !this.drag) this.clearSelection();
      };
      const onWheel = (event: WheelEvent): void => {
        const delta = Math.max(-160, Math.min(160, event.deltaY));
        const factor = Math.exp(delta * 0.0016);
        const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.zoomFactor * factor));
        if (Math.abs(nextZoom - this.zoomFactor) < 0.001) return;
        event.preventDefault();
        this.zoom(factor);
      };
      const onDoubleClick = (event: MouseEvent): void => {
        if (this.pick(event.clientX, event.clientY) >= 0) return;
        event.preventDefault();
        this.clearSelection();
        this.reset();
      };
      const onReduced = (): void => {
        this.paused.value = this.reduced?.matches ?? false;
        if (this.paused.value && (this.animating || this.replaying)) this.finishAnimations();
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
        this.clearGuides();
        for (const disposable of this.disposables) disposable.dispose();
        this.labelRenderer?.domElement.remove();
        this.renderer?.dispose();
      };
      this.transitionToView(this.options.view.value);
      this.resume();
    } catch (error) {
      console.error('Terrain scene initialization failed', error);
      this.failed.value = true;
    }
  }

  dispose(): void {
    this.disposed = true;
    this.cleanup?.();
  }
}
