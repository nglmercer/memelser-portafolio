import {
  BatchedMesh3D,
  FlatMaterial,
  Material3D,
  Matrix4,
  Mesh3D,
  PlaneGeometry,
  Quaternion,
  RenderPassBit,
  SphereGeometry,
  Sprite3D,
  TorusGeometry,
  type BaseMaterial3D,
  type Container3D,
} from '@pixi/3d';
import type { Texture } from 'pixi.js';
import type { ActivityModel } from '../../core/model';
import {
  galaxyPositionAt,
  type GalaxyLayout,
  type Point3,
  type StarSet,
} from '../../procedural/galaxy';
import type { Palette } from '../palette';
import type { QualityProfile } from '../quality';
import { atmosphereBit, cosmicStarBit, NEVER_IGNITED, timelineRibbonBit } from '../shaderBits';
import {
  DisposalBag,
  buildRibbonGeometry,
  fillBillboardSlot,
  mixTuples,
  moveBillboardSlot,
  rgbToHex,
  scaleTuple,
  type SlotFrame,
  type WorldContext,
  type WorldHandle,
  type WorldScene,
} from './shared';

/**
 * The galaxy world: the timeline as a living logarithmic spiral of stars.
 *
 * - One star per day riding the data arm. Stars ahead of the cursor glow
 *   faintly as ghosts; stars behind are lit, and each one flares when the
 *   cursor first reaches it (tracked on the CPU, shaded on the GPU).
 * - A companion population around the arm, a mirror arm, a bulge and a halo.
 * - A comet head with a fading billboard tail riding the spiral at the cursor.
 * - Checkpoint arcs at each year and beads at each month start.
 *
 * A full history is ~3.5k billboards in six instanced draws — trivial for any
 * GPU that can start a canvas at all.
 */

/** Billboard count behind the head. */
const TAIL_LENGTH = 42;
/** A seek longer than this ignites silently instead of flaring every star. */
const SILENT_SEEK_DAYS = 220;
/** Plane half-size of the disk glow in world units. */

const ALWAYS_LIT = -1000;

export function buildGalaxyWorld(
  scene: WorldScene,
  model: ActivityModel,
  layout: GalaxyLayout,
  palette: Palette,
  quality: QualityProfile,
): WorldHandle {
  const { pixi3d, view, glowTexture } = scene;
  const bag = new DisposalBag();
  const frame: SlotFrame = { matrix: new Matrix4(), identity: new Quaternion() };

  const root = new pixi3d.Container3D({ label: 'galaxy-root' });
  view.root.addChild(root);

  const scratch: Point3 = { x: 0, y: 0, z: 0 };

  // ---- Materials ----------------------------------------------------------
  const makeStarMaterial = (ghostAlpha: number, gain: number): FlatMaterial => {
    const material = new FlatMaterial({
      baseColorTexture: glowTexture,
      alphaMode: 'blend',
      doubleSided: true,
      extraBits: [cosmicStarBit],
      fog: false,
    });
    material.state.blendMode = 'add';
    material.data.cursor = 0;
    material.data.twinkle = 1;
    material.data.ghostAlpha = ghostAlpha;
    material.data.gain = gain;
    return bag.add(material);
  };
  const dataMaterial = makeStarMaterial(0.075, 1);
  const milestoneMaterial = makeStarMaterial(0.11, 0.86);
  const faintMaterial = makeStarMaterial(1, 0.5);
  const coreMaterial = makeStarMaterial(1, 0.78);
  const dustMaterial = makeStarMaterial(1, 0.3);
  const tailMaterial = makeStarMaterial(1, 0.95);
  const starMaterials: FlatMaterial[] = [dataMaterial, milestoneMaterial, faintMaterial, coreMaterial, dustMaterial, tailMaterial];

  const atmosphereMaterial = bag.add(
    new FlatMaterial({ alphaMode: 'blend', doubleSided: true, extraBits: [atmosphereBit], fog: false }),
  );
  atmosphereMaterial.state.blendMode = 'add';
  atmosphereMaterial.data.gain = 0.5;

  const makeArcMaterial = (): FlatMaterial => {
    const material = new FlatMaterial({ alphaMode: 'blend', fog: false, doubleSided: true });
    material.state.blendMode = 'add';
    return bag.add(material);
  };

  // ---- Batch builder --------------------------------------------------------
  const makeBatch = (size: number, label: string): BatchedMesh3D => {
    const batch = new pixi3d.BatchedMesh3D({
      size: Math.max(1, size),
      instanceData: { birth: { value: [ALWAYS_LIT, 0, 0, NEVER_IGNITED], type: 'vec4<f32>' } },
      cull: 'off',
      label,
    });
    root.addChild(batch);
    return bag.add(batch);
  };

  const fillSet = (batch: BatchedMesh3D, set: StarSet, material: BaseMaterial3D, sizeScale = 1): void => {
    for (let i = 0; i < set.count; i++) {
      fillBillboardSlot(
        batch,
        i,
        material,
        frame,
        [set.positions[i * 3], set.positions[i * 3 + 1], set.positions[i * 3 + 2]],
        Math.max(0.02, set.size[i] * sizeScale),
        [ALWAYS_LIT, set.seed[i], set.intensity[i], NEVER_IGNITED],
      );
    }
  };

  // ---- Data stars: one per day, igniting with the cursor -----------------------
  const stars = layout.stars;
  const dataBatch = makeBatch(model.length, 'galaxy-data-stars');
  const ignition = new Float32Array(model.length).fill(NEVER_IGNITED);
  for (let i = 0; i < model.length; i++) {
    fillBillboardSlot(
      dataBatch,
      i,
      dataMaterial,
      frame,
      [stars.positions[i * 3], stars.positions[i * 3 + 1], stars.positions[i * 3 + 2]],
      stars.size[i],
      [i, stars.seed[i], stars.intensity[i], NEVER_IGNITED],
    );
  }

  // ---- Dressing populations -----------------------------------------------------
  const companionBatch = makeBatch(layout.companions.count, 'galaxy-companions');
  fillSet(companionBatch, layout.companions, faintMaterial);
  const coreBatch = makeBatch(layout.core.count, 'galaxy-core');
  fillSet(coreBatch, layout.core, coreMaterial);

  const dustBatch = makeBatch(layout.dust.count, 'galaxy-dust');
  for (let i = 0; i < layout.dust.count; i++) {
    fillBillboardSlot(
      dustBatch,
      i,
      dustMaterial,
      frame,
      [layout.dust.positions[i * 3], layout.dust.positions[i * 3 + 1], layout.dust.positions[i * 3 + 2]],
      layout.dust.scale[i],
      [ALWAYS_LIT, layout.dust.seed[i], layout.dust.glow[i], NEVER_IGNITED],
    );
  }

  const beadBatch = makeBatch(layout.monthMarks.length, 'galaxy-month-beads');
  for (let i = 0; i < layout.monthMarks.length; i++) {
    const mark = layout.monthMarks[i];
    fillBillboardSlot(beadBatch, i, milestoneMaterial, frame, [mark.x, mark.y, mark.z], 0.062, [mark.index, 0.31 + i * 0.017, 0.78, NEVER_IGNITED]);
  }

  // ---- Disk glow -------------------------------------------------------------------
  const atmosphere = bag.add(
    new Mesh3D({
      geometry: new PlaneGeometry({ width: layout.radius * 2.1, height: layout.radius * 2.1 }),
      material: atmosphereMaterial,
      rotation: { x: -Math.PI / 2, y: 0, z: 0 },
    }),
  );
  atmosphere.position.set(0, -0.16, 0);
  root.addChild(atmosphere);
  bag.add(atmosphere.geometry);

  // ---- Year guide rings: one faint perfect circle per year boundary -----------
  const guideMaterial = bag.add(new FlatMaterial({ alphaMode: 'blend', doubleSided: true, fog: false }));
  guideMaterial.state.blendMode = 'add';
  guideMaterial.alpha = 0.16;
  const guideSegments = 180;
  for (let y = 0; y < layout.yearGates.length; y++) {
    const radius = layout.yearGates[y].radius;
    const ringPositions: number[] = [];
    const ringNormals: number[] = [];
    const ringUvs: number[] = [];
    const ringIndices: number[] = [];
    const halfWidth = 0.022;
    for (let i = 0; i <= guideSegments; i++) {
      const u = i / guideSegments;
      const angle = u * Math.PI * 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      ringPositions.push(cos * (radius - halfWidth), -0.02, sin * (radius - halfWidth));
      ringPositions.push(cos * (radius + halfWidth), -0.02, sin * (radius + halfWidth));
      ringNormals.push(0, 1, 0, 0, 1, 0);
      ringUvs.push(u, 0, u, 1);
    }
    for (let i = 0; i < guideSegments; i++) {
      const a = i * 2;
      const b = a + 2;
      ringIndices.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const ringGeometry = bag.add(
      new pixi3d.Geometry3D({
        positions: new Float32Array(ringPositions),
        normals: new Float32Array(ringNormals),
        uvs: new Float32Array(ringUvs),
        indices: new Uint32Array(ringIndices),
      }),
    );
    root.addChild(bag.add(new Mesh3D({ geometry: ringGeometry, material: guideMaterial, castShadow: false, receiveShadow: false })));
  }

  // ---- Central bulge glow: always present, the focal point even at day zero ----
  const coreGlow = new Sprite3D({ texture: glowTexture, height: 2.6, alpha: 0.75, alphaMode: 'blend', position: { x: 0, y: 0.1, z: 0 } });
  if (coreGlow.material) coreGlow.material.state.blendMode = 'add';
  root.addChild(bag.add(coreGlow));

  // ---- Route ribbon: future path faint, travelled path bright -------------------
  const routePositions = new Float32Array(model.length * 3);
  routePositions.set(layout.pathPositions);
  const routeMaterial = bag.add(
    new FlatMaterial({ alphaMode: 'blend', doubleSided: true, extraBits: [timelineRibbonBit], fog: false }),
  );
  routeMaterial.state.blendMode = 'add';
  routeMaterial.data.progress = 0;
  routeMaterial.data.futureAlpha = 0.12;
  routeMaterial.data.gain = 0.9;
  const routeGeometry = bag.add(buildRibbonGeometry(pixi3d, routePositions, 0.115, 0.035));
  const route = bag.add(new Mesh3D({ geometry: routeGeometry, material: routeMaterial, castShadow: false, receiveShadow: false }));
  root.addChild(route);

  // ---- Year checkpoint arcs ------------------------------------------------------------
  const arcMaterials: FlatMaterial[] = [];
  const arcs: Mesh3D[] = [];
  for (const gate of layout.yearGates) {
    const material = makeArcMaterial();
    material.alpha = 0.42;
    const arc = bag.add(
      new Mesh3D({
        geometry: new TorusGeometry({ radius: gate.radius, tube: 0.014, radialSegments: 6, tubularSegments: 40, arc: 0.3 }),
        material,
        rotation: { x: 0, y: -gate.angle + 0.15, z: 0 },
        position: { x: 0, y: gate.y, z: 0 },
      }),
    );
    root.addChild(arc);
    bag.add(arc.geometry);
    arcMaterials.push(material);
    arcs.push(arc);
  }

  // ---- Comet head, halo and tail --------------------------------------------------------
  const headMaterial = bag.add(
    new Material3D({ baseColor: 0x101010, emissive: { color: 0xffffff, strength: 6 }, roughness: 0.4 }),
  );
  const head = bag.add(
    new Mesh3D({ geometry: new SphereGeometry({ radius: 0.075, widthSegments: 18, heightSegments: 12 }), material: headMaterial }),
  );
  root.addChild(head);
  bag.add(head.geometry);

  const makeGlow = (height: number, alpha: number): Sprite3D => {
    const sprite = new Sprite3D({
      texture: glowTexture,
      height,
      alpha,
      alphaMode: 'blend',
      position: { x: 0, y: 0, z: 0 },
    });
    if (sprite.material) sprite.material.state.blendMode = 'add';
    root.addChild(sprite);
    return bag.add(sprite);
  };
  const headGlow = makeGlow(0.95, 0.9);
  const headHalo = makeGlow(2.6, 0.28);

  const tailBatch = makeBatch(TAIL_LENGTH, 'galaxy-tail');
  const tailSlot: Point3 = { x: 0, y: 0, z: 0 };
  for (let k = 0; k < TAIL_LENGTH; k++) {
    fillBillboardSlot(tailBatch, k, tailMaterial, frame, [0, -50, 0], 0.05, [ALWAYS_LIT, (k * 0.618) % 1, 1 - k / TAIL_LENGTH, NEVER_IGNITED]);
  }

  // ---- Selection ring ---------------------------------------------------------------------
  const ringMaterial = makeArcMaterial();
  ringMaterial.alpha = 0.95;
  const selectionRing = bag.add(
    new Mesh3D({ geometry: new TorusGeometry({ radius: 0.17, tube: 0.011, radialSegments: 6, tubularSegments: 40 }), material: ringMaterial }),
  );
  selectionRing.visible = false;
  root.addChild(selectionRing);
  bag.add(selectionRing.geometry);

  // ---- Palette -------------------------------------------------------------------------------
  const applyPalette = (next: Palette): void => {
    dataMaterial.data.colorDim = [...scaleTuple(next.accent, 0.42), 1];
    dataMaterial.data.colorHot = [...next.accentHot, 1];
    milestoneMaterial.data.colorDim = [...scaleTuple(next.muted, 0.48), 1];
    milestoneMaterial.data.colorHot = [...mixTuples(next.accent, [1, 1, 1], 0.24), 1];
    tailMaterial.data.colorDim = [...scaleTuple(next.accent, 0.5), 1];
    tailMaterial.data.colorHot = [...next.accentHot, 1];
    faintMaterial.data.colorDim = [...scaleTuple(next.muted, 0.28), 1];
    faintMaterial.data.colorHot = [...mixTuples(next.muted, next.accent, 0.45), 1];
    coreMaterial.data.colorDim = [...scaleTuple(next.accent, 0.5), 1];
    coreMaterial.data.colorHot = [...mixTuples(next.accentHot, [1, 1, 1], 0.35), 1];
    dustMaterial.data.colorDim = [...next.accentCool, 1];
    dustMaterial.data.colorHot = [...scaleTuple(next.accent, 0.75), 1];
    atmosphereMaterial.data.innerColor = [...scaleTuple(next.accent, 0.3), 1];
    atmosphereMaterial.data.outerColor = [...next.accentCool, 1];
    if (headMaterial.emissive) headMaterial.emissive.color = rgbToHex(next.accentHot);
    headGlow.tint = rgbToHex(next.accentHot);
    headHalo.tint = rgbToHex(next.accent);
    guideMaterial.baseColor = rgbToHex(scaleTuple(next.muted, 0.75));
    coreGlow.tint = rgbToHex(next.accentHot);
    routeMaterial.data.futureColor = [...scaleTuple(next.muted, 0.42), 1];
    routeMaterial.data.elapsedColor = [...next.accent, 1];
    routeMaterial.data.headColor = [...next.accentHot, 1];
    for (const material of arcMaterials) material.baseColor = rgbToHex(next.accent);
    ringMaterial.baseColor = rgbToHex(next.accentHot);
  };
  applyPalette(palette);

  // ---- Quality --------------------------------------------------------------------------------
  const applyQuality = (next: QualityProfile): void => {
    for (const material of starMaterials) material.data.twinkle = next.twinkle ? 0.35 : 0;
    const keep = (batch: BatchedMesh3D, count: number): void => {
      const visible = Math.floor(count * next.dressingScale);
      for (let i = 0; i < count; i++) batch.setVisibleAt(i, i < visible);
    };
    keep(companionBatch, layout.companions.count);
    keep(dustBatch, layout.dust.count);
    atmosphere.visible = next.level !== 'low';
  };
  applyQuality(quality);

  // ---- Ignition tracking -----------------------------------------------------------------------
  let trackedCursor = -1;

  const writeIgnition = (index: number): void => {
    dataBatch.setInstanceDataAt(index, 'birth', index, stars.seed[index], stars.intensity[index], ignition[index]);
  };

  const trackIgnition = (cursor: number, time: number): void => {
    const previous = trackedCursor;
    trackedCursor = cursor;
    if (previous < 0) return;
    const silent = Math.abs(cursor - previous) > SILENT_SEEK_DAYS;
    if (cursor > previous) {
      const from = Math.max(0, Math.floor(previous) + 1);
      const to = Math.min(model.length - 1, Math.floor(cursor));
      for (let i = from; i <= to; i++) {
        ignition[i] = silent ? NEVER_IGNITED : time;
        writeIgnition(i);
      }
    } else if (cursor < previous) {
      const from = Math.max(0, Math.floor(cursor) + 1);
      const to = Math.min(model.length - 1, Math.floor(previous));
      for (let i = from; i <= to; i++) {
        ignition[i] = NEVER_IGNITED;
        writeIgnition(i);
      }
    }
  };

  const update = (context: WorldContext): void => {
    dataMaterial.data.cursor = context.cursor;
    milestoneMaterial.data.cursor = context.cursor;
    routeMaterial.data.progress = model.length > 1 ? Math.max(0, Math.min(1, context.cursor / (model.length - 1))) : 0;
    trackIgnition(context.cursor, context.time);

    // Head rides the clean spiral.
    galaxyPositionAt(layout, context.cursor, scratch);
    head.position.set(scratch.x, scratch.y, scratch.z);
    headGlow.position.set(scratch.x, scratch.y, scratch.z);
    headHalo.position.set(scratch.x, scratch.y, scratch.z);
    const pulse = 1 + Math.sin(context.time * 3.4) * 0.07;
    head.scale.set(pulse, pulse, pulse);
    headGlow.height = 0.95 * pulse;
    headHalo.height = 2.6 * (1 + Math.sin(context.time * 1.3 + 1.2) * 0.06);

    // Tail slides behind the head along the path.
    for (let k = 0; k < TAIL_LENGTH; k++) {
      galaxyPositionAt(layout, context.cursor - k, tailSlot);
      const fade = 1 - k / TAIL_LENGTH;
      moveBillboardSlot(tailBatch, k, frame, [tailSlot.x, tailSlot.y, tailSlot.z], 0.05 + 0.2 * fade * fade);
      tailBatch.setInstanceDataAt(k, 'birth', ALWAYS_LIT, (k * 0.618) % 1, fade * fade, NEVER_IGNITED);
    }

    for (let i = 0; i < arcs.length; i++) {
      const gate = layout.yearGates[i];
      arcs[i].visible = context.cursor >= gate.index - 0.5;
    }

    selectionRing.rotation.y = context.time * 0.9;
  };

  // ---- Picking -------------------------------------------------------------------------------------
  const pick = (origin: { x: number; y: number; z: number }, direction: { x: number; y: number; z: number }): number => {
    const ox = origin.x;
    const oy = origin.y;
    const oz = origin.z;
    // Ray vs data stars only — dressing is decorative. The closest star along
    // the ray wins, within a tolerance that grows with the star's own size.
    let best = -1;
    let bestAlong = Infinity;
    for (let i = 0; i < model.length; i++) {
      const px = stars.positions[i * 3] - ox;
      const py = stars.positions[i * 3 + 1] - oy;
      const pz = stars.positions[i * 3 + 2] - oz;
      const along = px * direction.x + py * direction.y + pz * direction.z;
      if (along <= 0) continue;
      const cx = px - direction.x * along;
      const cy = py - direction.y * along;
      const cz = pz - direction.z * along;
      const lateral = Math.sqrt(cx * cx + cy * cy + cz * cz);
      if (lateral <= Math.max(0.13, stars.size[i] * 1.7) && along < bestAlong) {
        bestAlong = along;
        best = i;
      }
    }
    return best;
  };

  const positionAt = (position: number, out: { x: number; y: number; z: number }): void => {
    galaxyPositionAt(layout, position, scratch);
    out.x = scratch.x;
    out.y = scratch.y;
    out.z = scratch.z;
  };

  const setSelection = (index: number): void => {
    if (index < 0 || index >= model.length) {
      selectionRing.visible = false;
      return;
    }
    selectionRing.visible = true;
    selectionRing.position.set(stars.positions[index * 3], stars.positions[index * 3 + 1], stars.positions[index * 3 + 2]);
    const size = stars.size[index] * 1.9 + 0.12;
    selectionRing.scale.set(size / 0.17, size / 0.17, size / 0.17);
  };

  return {
    root,
    setActive(active: boolean): void {
      root.visible = active;
    },
    update,
    applyPalette,
    applyQuality,
    pick,
    positionAt,
    setSelection,
    radius: layout.radius,
    dispose(): void {
      view.root.removeChild(root);
      bag.dispose();
    },
  };
}
