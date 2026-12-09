import { PlaneGeometry, RenderPassBit, type Container3D, type Quaternion, type Matrix4, type BaseMaterial3D, type BatchedMesh3D, type Geometry3D, type View3D } from '@pixi/3d';
import type { Texture } from 'pixi.js';
import type { Palette } from '../palette';
import type { QualityProfile } from '../quality';

/**
 * Contracts shared by the procedural worlds. A world owns its scene graph and
 * knows how to draw, recolour, degrade and pick itself; the controller owns
 * the clock, the camera and the DOM.
 */

export interface WorldScene {
  pixi: typeof import('pixi.js');
  pixi3d: typeof import('@pixi/3d');
  view: View3D;
  /** Shared radial glow texture for billboards and halos. */
  glowTexture: Texture;
}

export interface WorldContext {
  /** Fractional day index the timeline sits on. */
  cursor: number;
  /** Seconds since the scene started (drives twinkle and pulses). */
  time: number;
  /** Seconds elapsed since the previous frame, clamped by the controller. */
  dt: number;
  /** True when motion is reduced: state changes snap instead of animating. */
  instant: boolean;
  palette: Palette;
  quality: QualityProfile;
}

export interface PointOut {
  x: number;
  y: number;
  z: number;
}

export interface WorldHandle {
  root: Container3D;
  /** Shows or hides the world, lights included. */
  setActive(active: boolean): void;
  update(context: WorldContext): void;
  applyPalette(palette: Palette): void;
  applyQuality(quality: QualityProfile): void;
  /** Returns the day index under the ray, or -1. */
  pick(origin: { x: number; y: number; z: number }, direction: { x: number; y: number; z: number }): number;
  /** World position of a day (used for tooltips and camera targets). */
  positionAt(position: number, out: PointOut): void;
  setSelection(index: number): void;
  /** Optional LOD switch: false hides fine detail for distant/overview rendering. */
  setDetail?(visible: boolean): void;
  /** Rough bounding radius, for camera fitting. */
  radius: number;
  dispose(): void;
}

/** Object-space frame reused for every slot write — never allocated per slot. */
export interface SlotFrame {
  matrix: Matrix4;
  identity: Quaternion;
}

/** Linear-light triple → 0xRRGGBB for `baseColor`, `tint` and `emissive.color`. */
export function rgbToHex(rgb: readonly [number, number, number]): number {
  const toSrgb = (channel: number): number =>
    Math.max(0, Math.min(255, Math.round(255 * (channel <= 0.0031308 ? channel * 12.92 : 1.055 * Math.pow(channel, 1 / 2.4) - 0.055))));
  return (toSrgb(rgb[0]) << 16) | (toSrgb(rgb[1]) << 8) | toSrgb(rgb[2]);
}

/** sRGB hex → linear-light triple. */
export function hexToLinear(hex: number): [number, number, number] {
  const channel = (value: number): number => {
    const srgb = value / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  };
  return [channel((hex >> 16) & 255), channel((hex >> 8) & 255), channel(hex & 255)];
}

export function mixTuples(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

export function scaleTuple(a: readonly [number, number, number], scale: number): [number, number, number] {
  return [a[0] * scale, a[1] * scale, a[2] * scale];
}

/**
 * Writes one camera-facing glow quad into a batch: shared sprite geometry,
 * spherical billboard, an affine matrix whose X/Y scale is the world size and
 * the four per-instance floats the star shader reads as `instance.birth`.
 */
export function fillBillboardSlot(
  batch: BatchedMesh3D,
  index: number,
  material: BaseMaterial3D,
  frame: SlotFrame,
  position: readonly [number, number, number],
  size: number,
  birth: readonly [number, number, number, number],
  passes: number = RenderPassBit.TRANSPARENT,
): void {
  batch.setGeometryAt(index, PlaneGeometry.spriteQuad);
  const slot = batch.items[index];
  if (slot) {
    slot.billboardMode = 'spherical';
    batch.invalidate(index);
  }
  batch.setMaterialAt(index, material);
  batch.setMatrixAt(index, frame.matrix.identity().compose({ x: position[0], y: position[1], z: position[2] }, frame.identity, { x: size, y: size, z: 1 }));
  batch.setInstanceDataAt(index, 'birth', birth[0], birth[1], birth[2], birth[3]);
  batch.setPassesAt(index, passes);
}

/** Rewrites only the transform and size of an already-filled billboard slot. */
export function moveBillboardSlot(
  batch: BatchedMesh3D,
  index: number,
  frame: SlotFrame,
  position: readonly [number, number, number],
  size: number,
): void {
  batch.setMatrixAt(index, frame.matrix.identity().compose({ x: position[0], y: position[1], z: position[2] }, frame.identity, { x: size, y: size, z: 1 }));
}


/**
 * Builds a horizontal ribbon following a 3D path. UV.x is normalized progress
 * along the path and UV.y runs across it, which lets one shader draw both the
 * faint future route and the bright elapsed route without per-frame geometry
 * writes. The input path may already repeat its first point for closed loops.
 */
export function buildRibbonGeometry(
  pixi3d: typeof import('@pixi/3d'),
  pathPositions: Float32Array,
  width: number,
  yOffset = 0,
): Geometry3D {
  const count = Math.floor(pathPositions.length / 3);
  const vertexCount = count * 2;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices = new Uint32Array(Math.max(0, count - 1) * 6);
  const half = width / 2;

  for (let i = 0; i < count; i++) {
    const previous = Math.max(0, i - 1) * 3;
    const next = Math.min(count - 1, i + 1) * 3;
    const here = i * 3;
    let tx = pathPositions[next] - pathPositions[previous];
    let tz = pathPositions[next + 2] - pathPositions[previous + 2];
    const length = Math.hypot(tx, tz);
    if (length > 1e-7) {
      tx /= length;
      tz /= length;
    } else {
      tx = 1;
      tz = 0;
    }
    // A horizontal perpendicular. Either side is fine: the strip is symmetric
    // and the materials that use it are double-sided.
    const nx = tz;
    const nz = -tx;
    const x = pathPositions[here];
    const y = pathPositions[here + 1] + yOffset;
    const z = pathPositions[here + 2];
    const u = count > 1 ? i / (count - 1) : 0;

    positions[i * 6] = x - nx * half;
    positions[i * 6 + 1] = y;
    positions[i * 6 + 2] = z - nz * half;
    positions[i * 6 + 3] = x + nx * half;
    positions[i * 6 + 4] = y;
    positions[i * 6 + 5] = z + nz * half;
    normals[i * 6 + 1] = 1;
    normals[i * 6 + 4] = 1;
    uvs[i * 4] = u;
    uvs[i * 4 + 1] = 0;
    uvs[i * 4 + 2] = u;
    uvs[i * 4 + 3] = 1;
  }

  for (let i = 0; i + 1 < count; i++) {
    const a = i * 2;
    const b = a + 2;
    indices[i * 6] = a;
    indices[i * 6 + 1] = b;
    indices[i * 6 + 2] = a + 1;
    indices[i * 6 + 3] = a + 1;
    indices[i * 6 + 4] = b;
    indices[i * 6 + 5] = b + 1;
  }

  return new pixi3d.Geometry3D({ positions, normals, uvs, indices });
}

/** Calls `destroy` on everything it was given, ignoring double destroys. */
export class DisposalBag {
  private readonly items: unknown[] = [];

  add<T>(item: T): T {
    this.items.push(item);
    return item;
  }

  dispose(): void {
    for (const item of this.items.reverse()) {
      try {
        (item as { destroy?: (options?: unknown) => void }).destroy?.();
      } catch {
        /* already released with the graph */
      }
    }
    this.items.length = 0;
  }
}
