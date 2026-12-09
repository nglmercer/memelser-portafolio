import {
  AmbientLight,
  BatchedMesh3D,
  CubeGeometry,
  DirectionalLight,
  FlatMaterial,
  Geometry3D,
  Material3D,
  Matrix4,
  Mesh3D,
  PlaneGeometry,
  PointLight,
  Quaternion,
  RenderPassBit,
  SphereGeometry,
  Sprite3D,
  type BaseMaterial3D,
  type Light,
} from '@pixi/3d';
import type { ActivityModel } from '../../core/model';
import {
  CITY_STREET_HALF,
  cityPositionAt,
  cityRotationForAngle,
  type CityBuilding,
  type CityLayout,
} from '../../procedural/city';
import type { Palette } from '../palette';
import type { QualityProfile } from '../quality';
import {
  buildingTintBit,
  cityGroundBit,
  cityDistrictBit,
  cityWindowBit,
  cosmicStarBit,
  ghostSlabBit,
  NEVER_IGNITED,
  selectionRingBit,
  streetBit,
  timelineRibbonBit,
} from '../shaderBits';
import { BuildSprings } from '../buildSprings';
import {
  DisposalBag,
  buildRibbonGeometry,
  fillBillboardSlot,
  mixTuples,
  rgbToHex,
  scaleTuple,
  type SlotFrame,
  type WorldContext,
  type WorldHandle,
  type WorldScene,
} from './shared';

/**
 * The city world: the timeline as a skyline that builds and unbuilds itself.
 *
 * - One building per day on a two-sided street. A day's height is its
 *   contributions: every four light a window, and the floors needed for those
 *   windows set the height, so the skyline is the data.
 * - Buildings rise on an underdamped spring when the cursor reaches them and
 *   collapse when it rewinds. The next stretch of days stands as translucent
 *   ghost slabs — the blueprint of what is coming.
 * - ~10k window quads ignite additively with a per-window stagger.
 * - Street lamps, year avenues with gates, landmark crowns, and a light drone
 *   that rides the street under the cursor.
 */

/** How many future days stand as ghosts ahead of the cursor. */
const GHOST_WINDOW = 10000;
/** A seek longer than this snaps buildings into place instead of animating. */
const SILENT_SEEK_DAYS = 220;
const ALWAYS_LIT = -1000;
const LAMP_HEIGHT = 2.7;
const WINDOW_WIDTH = 0.21;
const WINDOW_HEIGHT = 0.3;

/** Rectangular ground plates under each month neighbourhood block. */
function buildDistrictPlatesGeometry(pixi3d: typeof import('@pixi/3d'), layout: CityLayout): Geometry3D {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const rows = 4;

  for (const district of layout.districts) {
    const shade = 0.56 + ((district.index + district.year) % 3) * 0.17;
    const alpha = district.index % 2 === 0 ? 0.34 : 0.25;
    const base = positions.length / 3;
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      const z = district.minZ + (district.maxZ - district.minZ) * v;
      const progress = district.progressStart + (district.progressEnd - district.progressStart) * v;
      positions.push(district.minX, 0.006, z, district.maxX, 0.006, z);
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(progress, 0, progress, 1);
      colors.push(shade, shade, shade, alpha, shade, shade, shade, alpha);
    }
    for (let r = 0; r < rows; r++) {
      const a = base + r * 2;
      const b = a + 2;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  return new pixi3d.Geometry3D({
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    colors: new Float32Array(colors),
    indices: new Uint32Array(indices),
  });
}

/** Small green-ish park quads filling the empty slots of partial month blocks. */
function buildParkGeometry(pixi3d: typeof import('@pixi/3d'), layout: CityLayout): Geometry3D {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const half = 0.72;
  for (let i = 0; i < layout.parkCount; i++) {
    const x = layout.parkPositions[i * 2];
    const z = layout.parkPositions[i * 2 + 1];
    const base = positions.length / 3;
    positions.push(x - half, 0.009, z - half, x + half, 0.009, z - half, x - half, 0.009, z + half, x + half, 0.009, z + half);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    uvs.push(0, 0, 1, 0, 0, 1, 1, 1);
    indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }
  return new pixi3d.Geometry3D({
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint32Array(indices),
  });
}

/** Continuous shared podiums under each built row — hybrid block fabric. */
function buildPodiumSpecs(layout: CityLayout): { x: number; z: number; width: number }[] {
  const rows = new Map<string, { minX: number; maxX: number; z: number }>();
  for (const building of layout.buildings) {
    const key = `${building.block}:${building.row}`;
    const entry = rows.get(key);
    if (entry) {
      entry.minX = Math.min(entry.minX, building.x - building.width / 2);
      entry.maxX = Math.max(entry.maxX, building.x + building.width / 2);
    } else {
      rows.set(key, { minX: building.x - building.width / 2, maxX: building.x + building.width / 2, z: building.z });
    }
  }
  const specs: { x: number; z: number; width: number }[] = [];
  for (const row of rows.values()) {
    specs.push({ x: (row.minX + row.maxX) / 2, z: row.z, width: row.maxX - row.minX + 0.5 });
  }
  return specs;
}

interface PropSpec {
  building: number;
  /** Footprint relative to the building, 1 = same. */
  footprint: number;
  /** Height in world units at full rise. */
  height: number;
  /** Colour multiplier relative to the building tint. */
  shade: number;
}

/** Builds the city world and attaches it under `view.root`. */
export function buildCityWorld(
  scene: WorldScene,
  model: ActivityModel,
  layout: CityLayout,
  palette: Palette,
  quality: QualityProfile,
): WorldHandle {
  const { pixi3d, view, glowTexture } = scene;
  const bag = new DisposalBag();
  const frame: SlotFrame = { matrix: new Matrix4(), identity: new Quaternion() };
  const radialRotation = new Quaternion();
  const upAxis = { x: 0, y: 1, z: 0 };

  const root = new pixi3d.Container3D({ label: 'city-root' });
  view.root.addChild(root);

  const length = model.length;
  const buildings = layout.buildings;
  const scratchPoint = { x: 0, y: 0, z: 0 };

  // ---- Lights: a cool moon with camera-following shadows, a soft fill ---------
  const moon = bag.add(
    new DirectionalLight({
      color: 0xd6ddff,
      intensity: 2.9,
      castShadow: true,
      shadow: { cascades: 3, maxDistance: 120, normalBias: 0.05 },
    }),
  );
  moon.position.set(-40, 58, 30);
  moon.lookAt({ x: 0, y: 0, z: 0 });
  root.addChild(moon);
  const fill = bag.add(new AmbientLight({ color: 0x8b99bd, intensity: 2.4 }));
  root.addChild(fill);

  // ---- Materials ----------------------------------------------------------------
  const buildingMaterial = bag.add(
    new Material3D({ roughness: 0.82, metallic: 0.04, extraBits: [buildingTintBit] }),
  );
  const streetMaterial = bag.add(new Material3D({ roughness: 0.92, metallic: 0, doubleSided: true, extraBits: [streetBit] }));
  streetMaterial.data.dashColor = [1, 1, 1, 1];
  streetMaterial.data.laneColor = [1, 1, 1, 1];
  const groundMaterial = bag.add(new Material3D({ roughness: 1, metallic: 0, extraBits: [cityGroundBit] }));
  groundMaterial.data.lineColor = [1, 1, 1, 1];
  groundMaterial.data.spacingU = 44;
  groundMaterial.data.spacingV = 44;

  const windowMaterial = bag.add(new FlatMaterial({ alphaMode: 'blend', extraBits: [cityWindowBit] }));
  windowMaterial.state.blendMode = 'add';
  windowMaterial.data.cursor = 0;
  windowMaterial.data.idleAlpha = 0.035;
  windowMaterial.data.gain = 0.92;

  const ghostMaterial = bag.add(new FlatMaterial({ alphaMode: 'blend', extraBits: [ghostSlabBit], fog: false }));
  ghostMaterial.data.cursor = 0;
  ghostMaterial.data.ghostAlpha = 0.034;

  const lampMaterial = bag.add(
    new FlatMaterial({
      baseColorTexture: glowTexture,
      alphaMode: 'blend',
      doubleSided: true,
      extraBits: [cosmicStarBit],
    }),
  );
  lampMaterial.state.blendMode = 'add';
  lampMaterial.data.cursor = 0;
  lampMaterial.data.twinkle = 1;
  lampMaterial.data.ghostAlpha = 1;
  lampMaterial.data.gain = 0.9;

  const markerMaterial = bag.add(
    new FlatMaterial({
      baseColorTexture: glowTexture,
      alphaMode: 'blend',
      doubleSided: true,
      extraBits: [cosmicStarBit],
      fog: false,
    }),
  );
  markerMaterial.state.blendMode = 'add';
  markerMaterial.data.cursor = 0;
  markerMaterial.data.twinkle = 1;
  markerMaterial.data.ghostAlpha = 0.14;
  markerMaterial.data.gain = 0.82;

  const districtMaterial = bag.add(
    new FlatMaterial({ alphaMode: 'blend', doubleSided: true, vertexColors: true, extraBits: [cityDistrictBit], fog: false }),
  );
  districtMaterial.data.progress = 0;
  districtMaterial.data.monthWidth = 1 / Math.max(1, layout.districts.length);

  const progressMaterial = bag.add(
    new FlatMaterial({ alphaMode: 'blend', doubleSided: true, extraBits: [timelineRibbonBit], fog: false }),
  );
  progressMaterial.state.blendMode = 'add';
  progressMaterial.data.progress = 0;
  progressMaterial.data.futureAlpha = 0.075;
  progressMaterial.data.gain = 0.68;

  const gateMaterial = bag.add(
    new Material3D({ roughness: 0.45, metallic: 0.3, emissive: { color: 0xffffff, strength: 1.6 } }),
  );
  const crownMaterial = bag.add(
    new Material3D({ baseColor: 0x101010, emissive: { color: 0xffffff, strength: 3.4 }, roughness: 0.3 }),
  );
  const droneMaterial = bag.add(
    new Material3D({ baseColor: 0x101010, emissive: { color: 0xffffff, strength: 6 }, roughness: 0.4 }),
  );

  // ---- Ground, neighbourhood plates and the snake streets -------------------
  const groundWidth = (layout.bounds.maxX - layout.bounds.minX) + 34;
  const groundDepth = (layout.bounds.maxZ - layout.bounds.minZ) + 34;
  const ground = bag.add(
    new Mesh3D({
      geometry: new PlaneGeometry({ width: groundWidth, height: groundDepth }),
      material: groundMaterial,
      rotation: { x: -Math.PI / 2, y: 0, z: 0 },
      receiveShadow: true,
    }),
  );
  ground.position.set(0, -0.055, 0);
  root.addChild(ground);
  bag.add(ground.geometry);

  const districtGeometry = bag.add(buildDistrictPlatesGeometry(pixi3d, layout));
  const districtPlates = bag.add(new Mesh3D({ geometry: districtGeometry, material: districtMaterial, castShadow: false, receiveShadow: false }));
  root.addChild(districtPlates);

  const parkMaterial = bag.add(new Material3D({ roughness: 1, metallic: 0, doubleSided: true }));
  parkMaterial.baseColor = 0x14210f;
  const parkGeometry = bag.add(buildParkGeometry(pixi3d, layout));
  const parkMesh = bag.add(new Mesh3D({ geometry: parkGeometry, material: parkMaterial, receiveShadow: true }));
  root.addChild(parkMesh);

  // Shared podiums: permanent streetscape fabric grouping each row visually.
  const podiumMaterial = bag.add(new Material3D({ roughness: 0.9, metallic: 0.05 }));
  podiumMaterial.baseColor = 0x2e3644;
  const podiumSpecs = buildPodiumSpecs(layout);
  const podiumGeometry = bag.add(new CubeGeometry({ width: 1, height: 1, depth: 1 }));
  for (const spec of podiumSpecs) {
    const podium = bag.add(new Mesh3D({ geometry: podiumGeometry, material: podiumMaterial, receiveShadow: true, castShadow: false }));
    podium.position.set(spec.x, 0.16, spec.z);
    podium.scale.set(spec.width, 0.32, 1.9);
    root.addChild(podium);
  }

  // Park trees: one small trunk + foliage per few empty slots.
  const trunkMaterial = bag.add(new Material3D({ roughness: 1, metallic: 0 }));
  trunkMaterial.baseColor = 0x2a2018;
  const leafMaterial = bag.add(new Material3D({ roughness: 1, metallic: 0 }));
  leafMaterial.baseColor = 0x1d3a1e;
  const trunkGeometry = bag.add(new CubeGeometry({ width: 0.09, height: 0.5, depth: 0.09 }));
  const leafGeometry = bag.add(new SphereGeometry({ radius: 0.34, widthSegments: 10, heightSegments: 8 }));
  for (let i = 0; i < layout.parkCount; i += 2) {
    const x = layout.parkPositions[i * 2];
    const z = layout.parkPositions[i * 2 + 1];
    const trunk = bag.add(new Mesh3D({ geometry: trunkGeometry, material: trunkMaterial, castShadow: false }));
    trunk.position.set(x, 0.25, z);
    root.addChild(trunk);
    const leaf = bag.add(new Mesh3D({ geometry: leafGeometry, material: leafMaterial, castShadow: false }));
    leaf.position.set(x, 0.68, z);
    leaf.scale.set(1, 1.25, 1);
    root.addChild(leaf);
  }

  const streetGeometry = bag.add(buildRibbonGeometry(pixi3d, layout.streetPath, CITY_STREET_HALF * 2, 0.018));
  const street = bag.add(new Mesh3D({ geometry: streetGeometry, material: streetMaterial, receiveShadow: true }));
  root.addChild(street);

  const progressGeometry = bag.add(buildRibbonGeometry(pixi3d, layout.streetPath, 0.5, 0.046));
  const progressRibbon = bag.add(new Mesh3D({ geometry: progressGeometry, material: progressMaterial, castShadow: false, receiveShadow: false }));
  root.addChild(progressRibbon);

  // ---- Batches -----------------------------------------------------------------------
  const unitCube = bag.add(new CubeGeometry({ width: 1, height: 1, depth: 1 }));

  const makeTintedBatch = (size: number, label: string, cull: 'off' | 'cpu'): BatchedMesh3D => {
    const batch = new pixi3d.BatchedMesh3D({
      size: Math.max(1, size),
      instanceData: { tint: { value: [1, 1, 1, 1], type: 'vec4<f32>' } },
      cull,
      label,
    });
    root.addChild(batch);
    return bag.add(batch);
  };

  /** Linear-light facade tint for a day: level lifts it, landmarks warm it. */
  const tintFor = (building: CityBuilding, accent: readonly [number, number, number]): [number, number, number] => {
    const shade = 0.66 + building.level * 0.2 + (building.landmark ? 0.1 : 0);
    return building.landmark ? mixTuples([shade, shade, shade], accent, 0.34) : [shade, shade, shade * 1.04];
  };

  const buildingBatch = makeTintedBatch(length, 'city-buildings', 'cpu');
  for (let i = 0; i < length; i++) {
    const building = buildings[i];
    buildingBatch.setGeometryAt(i, unitCube);
    buildingBatch.setMaterialAt(i, buildingMaterial);
    buildingBatch.setMatrixAt(
      i,
      frame.matrix.identity().compose(
        { x: building.x, y: 0.0005, z: building.z },
        radialRotation.setFromAxisAngle(upAxis, building.rotation),
        { x: building.width, y: 0.001, z: building.depth },
      ),
    );
    buildingBatch.setInstanceDataAt(i, 'tint', 1, 1, 1, 1);
    buildingBatch.setPassesAt(i, RenderPassBit.OPAQUE | RenderPassBit.SHADOW);
    buildingBatch.setVisibleAt(i, false);
  }

  const ghostBatch = bag.add(
    new pixi3d.BatchedMesh3D({
      size: Math.max(1, length),
      instanceData: { birth: { value: [0, 0, 0, 0], type: 'vec4<f32>' } },
      cull: 'off',
      label: 'city-ghosts',
    }),
  );
  root.addChild(ghostBatch);
  for (let i = 0; i < length; i++) {
    const building = buildings[i];
    ghostBatch.setGeometryAt(i, unitCube);
    ghostBatch.setMaterialAt(i, ghostMaterial);
    ghostBatch.setMatrixAt(
      i,
      frame.matrix.identity().compose(
        { x: building.x, y: building.height / 2, z: building.z },
        radialRotation.setFromAxisAngle(upAxis, building.rotation),
        { x: building.width, y: building.height, z: building.depth },
      ),
    );
    ghostBatch.setInstanceDataAt(i, 'birth', i, (i * 0.618) % 1, 0, 0);
    ghostBatch.setPassesAt(i, RenderPassBit.TRANSPARENT);
    ghostBatch.setVisibleAt(i, i < GHOST_WINDOW);
  }

  // Rooftop dressing: stepped towers get a setback block, towers get an antenna.
  const props: PropSpec[] = [];
  const propSlot = new Int32Array(length).fill(-1);
  for (let i = 0; i < length; i++) {
    const building = buildings[i];
    if (building.variant === 'stepped') {
      propSlot[i] = props.length;
      props.push({ building: i, footprint: 0.58, height: building.height * 0.26, shade: 1.08 });
    } else if (building.variant === 'tower') {
      propSlot[i] = props.length;
      props.push({ building: i, footprint: 0.07, height: building.height * 0.2 + 0.6, shade: 0.7 });
    }
  }
  // Street-lamp poles ride in the same opaque batch.
  const lampCount = layout.lampCount;
  const propBatch = makeTintedBatch(props.length + lampCount, 'city-props', 'cpu');
  props.forEach((prop, slot) => {
    propBatch.setGeometryAt(slot, unitCube);
    propBatch.setMaterialAt(slot, buildingMaterial);
    propBatch.setMatrixAt(slot, frame.matrix.identity().makeScale(0.001, 0.001, 0.001));
    propBatch.setInstanceDataAt(slot, 'tint', 1, 1, 1, 1);
    propBatch.setPassesAt(slot, RenderPassBit.OPAQUE | RenderPassBit.SHADOW);
    propBatch.setVisibleAt(slot, false);
  });
  for (let i = 0; i < lampCount; i++) {
    const slot = props.length + i;
    const x = layout.lampPositions[i * 3];
    const z = layout.lampPositions[i * 3 + 2];
    propBatch.setGeometryAt(slot, unitCube);
    propBatch.setMaterialAt(slot, buildingMaterial);
    propBatch.setMatrixAt(slot, frame.matrix.identity().compose({ x, y: LAMP_HEIGHT / 2, z }, frame.identity, { x: 0.07, y: LAMP_HEIGHT, z: 0.07 }));
    propBatch.setInstanceDataAt(slot, 'tint', 0.5, 0.52, 0.58, 1);
    propBatch.setPassesAt(slot, RenderPassBit.OPAQUE | RenderPassBit.SHADOW);
  }

  const lampBatch = bag.add(
    new pixi3d.BatchedMesh3D({
      size: Math.max(1, lampCount),
      instanceData: { birth: { value: [ALWAYS_LIT, 0, 0, NEVER_IGNITED], type: 'vec4<f32>' } },
      cull: 'off',
      label: 'city-lamps',
    }),
  );
  root.addChild(lampBatch);
  for (let i = 0; i < lampCount; i++) {
    fillBillboardSlot(
      lampBatch,
      i,
      lampMaterial,
      frame,
      [layout.lampPositions[i * 3], LAMP_HEIGHT, layout.lampPositions[i * 3 + 2]],
      0.62,
      [ALWAYS_LIT, (i * 0.419) % 1, 0.85, NEVER_IGNITED],
    );
  }

  // ---- Month beads: one small ignition point at each neighbourhood boundary -----------
  const markerBatch = bag.add(
    new pixi3d.BatchedMesh3D({
      size: Math.max(1, layout.monthMarks.length),
      instanceData: { birth: { value: [0, 0, 0, NEVER_IGNITED], type: 'vec4<f32>' } },
      cull: 'off',
      label: 'city-month-markers',
    }),
  );
  root.addChild(markerBatch);
  for (let i = 0; i < layout.monthMarks.length; i++) {
    const mark = layout.monthMarks[i];
    fillBillboardSlot(
      markerBatch,
      i,
      markerMaterial,
      frame,
      [mark.x, 0.62, mark.z + CITY_STREET_HALF + 0.35],
      0.34,
      [mark.index, 0.23 + i * 0.031, 0.82, NEVER_IGNITED],
    );
  }

  // ---- Windows -----------------------------------------------------------------------------
  const windowCount = layout.windows.length;
  const windowGeometry = bag.add(new PlaneGeometry({ width: WINDOW_WIDTH, height: WINDOW_HEIGHT }));
  const windowBatch = bag.add(
    new pixi3d.BatchedMesh3D({
      size: Math.max(1, windowCount),
      instanceData: { birth: { value: [0, 0, 0, 0], type: 'vec4<f32>' } },
      cull: 'off',
      label: 'city-windows',
    }),
  );
  root.addChild(windowBatch);
  for (let i = 0; i < windowCount; i++) {
    const cityWindow = layout.windows[i];
    windowBatch.setGeometryAt(i, windowGeometry);
    windowBatch.setMaterialAt(i, windowMaterial);
    windowBatch.setMatrixAt(
      i,
      frame.matrix
        .identity()
        .compose(
          { x: cityWindow.x, y: cityWindow.y, z: cityWindow.z },
          radialRotation.setFromAxisAngle(upAxis, cityWindow.rotation),
          { x: 1, y: 1, z: 1 },
        ),
    );
    windowBatch.setInstanceDataAt(
      i,
      'birth',
      cityWindow.birth,
      cityWindow.stagger,
      cityWindow.warmth,
      cityWindow.warmth > 0 ? (i * 0.7549) % 1 : 0.5,
    );
    windowBatch.setPassesAt(i, RenderPassBit.TRANSPARENT);
  }

  // ---- Year gates: pylons and a beam spanning the avenue ------------------------------------
  const gateGlows: Sprite3D[] = [];
  const unitBox = (width: number, height: number, depth: number): CubeGeometry =>
    bag.add(new CubeGeometry({ width, height, depth }));
  for (const gate of layout.gates) {
    const pylonGeometry = unitBox(0.34, 4.4, 0.34);
    const normalX = Math.cos(gate.angle);
    const normalZ = Math.sin(gate.angle);
    const rotation = cityRotationForAngle(gate.angle);
    for (const side of [-1, 1]) {
      const offset = side * (CITY_STREET_HALF + 0.42);
      const pylon = bag.add(
        new Mesh3D({ geometry: pylonGeometry, material: gateMaterial, castShadow: true, rotation: { x: 0, y: rotation, z: 0 } }),
      );
      pylon.position.set(gate.x + normalX * offset, 2.2, gate.z + normalZ * offset);
      root.addChild(pylon);
    }
    const beam = bag.add(
      new Mesh3D({
        geometry: unitBox(0.26, 0.3, (CITY_STREET_HALF + 0.42) * 2),
        material: gateMaterial,
        castShadow: true,
        rotation: { x: 0, y: rotation, z: 0 },
      }),
    );
    beam.position.set(gate.x, 4.45, gate.z);
    root.addChild(beam);
    const glow = new Sprite3D({
      texture: glowTexture,
      height: 2.4,
      alpha: 0.5,
      alphaMode: 'blend',
      position: { x: gate.x, y: 4.5, z: gate.z },
    });
    if (glow.material) glow.material.state.blendMode = 'add';
    root.addChild(bag.add(glow));
    gateGlows.push(glow);
  }

  // ---- Landmark crowns --------------------------------------------------------------------------
  const crowns: (Mesh3D | null)[] = new Array(length).fill(null);
  const crownGlows: (Sprite3D | null)[] = new Array(length).fill(null);
  for (const building of buildings) {
    if (!building.landmark) continue;
    const crown = bag.add(
      new Mesh3D({
        geometry: unitBox(building.width * 0.62, 0.5, building.depth * 0.62),
        material: crownMaterial,
        castShadow: true,
        rotation: { x: 0, y: building.rotation, z: 0 },
      }),
    );
    crown.position.set(building.x, building.height + 0.25, building.z);
    crown.visible = false;
    root.addChild(crown);
    crowns[building.index] = crown;
    const glow = new Sprite3D({
      texture: glowTexture,
      height: 1.7,
      alpha: 0.6,
      alphaMode: 'blend',
      position: { x: building.x, y: building.height + 0.5, z: building.z },
    });
    if (glow.material) glow.material.state.blendMode = 'add';
    glow.visible = false;
    root.addChild(bag.add(glow));
    crownGlows[building.index] = glow;
  }

  // ---- Drone head ----------------------------------------------------------------------------------
  const drone = bag.add(
    new Mesh3D({ geometry: new SphereGeometry({ radius: 0.1, widthSegments: 18, heightSegments: 12 }), material: droneMaterial }),
  );
  root.addChild(drone);
  bag.add(drone.geometry);
  const droneGlow = new Sprite3D({ texture: glowTexture, height: 0.92, alpha: 0.58, alphaMode: 'blend', position: { x: 0, y: 2, z: 0 } });
  if (droneGlow.material) droneGlow.material.state.blendMode = 'add';
  root.addChild(bag.add(droneGlow));
  const droneLight = bag.add(new PointLight({ color: 0xffffff, intensity: 7, range: 12 }));
  root.addChild(droneLight);

  // ---- Selection ring ---------------------------------------------------------------------------------
  const ringMaterial = bag.add(
    new FlatMaterial({ alphaMode: 'blend', doubleSided: true, extraBits: [selectionRingBit], fog: false }),
  );
  ringMaterial.state.blendMode = 'add';
  const selectionRing = bag.add(
    new Mesh3D({ geometry: new PlaneGeometry({ width: 1, height: 1 }), material: ringMaterial, rotation: { x: -Math.PI / 2, y: 0, z: 0 } }),
  );
  selectionRing.visible = false;
  root.addChild(selectionRing);
  bag.add(selectionRing.geometry);

  // ---- Palette -----------------------------------------------------------------------------------------
  const applyPalette = (next: Palette): void => {
    buildingMaterial.baseColor = rgbToHex(mixTuples(next.surface, next.text, 0.3));
    for (let i = 0; i < length; i++) {
      const tint = tintFor(buildings[i], next.accent);
      buildingBatch.setInstanceDataAt(i, 'tint', tint[0], tint[1], tint[2], 1);
    }
    streetMaterial.baseColor = rgbToHex(mixTuples(next.bg, next.line, 0.5));
    streetMaterial.data.dashColor = [...scaleTuple(next.muted, 0.9), 1];
    streetMaterial.data.laneColor = [...scaleTuple(next.muted, 0.55), 1];
    groundMaterial.baseColor = rgbToHex(mixTuples(next.bg, next.surface, 0.55));
    groundMaterial.data.lineColor = [...scaleTuple(next.line, 0.9), 1];
    windowMaterial.data.warmDim = [...mixTuples(scaleTuple(next.accent, 0.5), [1, 0.72, 0.42], 0.35), 1];
    windowMaterial.data.warmHot = [...mixTuples(next.accentHot, [1, 0.86, 0.62], 0.45), 1];
    lampMaterial.data.colorDim = [...scaleTuple(next.accent, 0.55), 1];
    lampMaterial.data.colorHot = [...mixTuples(next.accentHot, [1, 0.9, 0.7], 0.5), 1];
    markerMaterial.data.colorDim = [...scaleTuple(next.muted, 0.48), 1];
    markerMaterial.data.colorHot = [...mixTuples(next.accent, [1, 1, 1], 0.22), 1];
    districtMaterial.baseColor = rgbToHex(mixTuples(next.line, next.accent, 0.34));
    districtMaterial.data.currentColor = [...next.accentHot, 1];
    progressMaterial.data.futureColor = [...scaleTuple(next.muted, 0.44), 1];
    progressMaterial.data.elapsedColor = [...next.accent, 1];
    progressMaterial.data.headColor = [...next.accentHot, 1];
    ghostMaterial.data.ghostColor = [...scaleTuple(next.muted, 0.5), 1];
    ghostMaterial.data.edgeColor = [...scaleTuple(next.accent, 0.55), 1];
    if (gateMaterial.emissive) gateMaterial.emissive.color = rgbToHex(next.accent);
    if (crownMaterial.emissive) crownMaterial.emissive.color = rgbToHex(next.accentHot);
    if (droneMaterial.emissive) droneMaterial.emissive.color = rgbToHex(next.accentHot);
    droneGlow.tint = rgbToHex(next.accentHot);
    droneLight.color = rgbToHex(next.accent);
    for (const glow of gateGlows) glow.tint = rgbToHex(next.accent);
    for (const glow of crownGlows) if (glow) glow.tint = rgbToHex(next.accentHot);
    ringMaterial.data.color = [...next.accentHot, 1];
    moon.color = rgbToHex(mixTuples([0.82, 0.85, 1], next.accent, 0.08));
    fill.color = rgbToHex(mixTuples([0.5, 0.55, 0.68], next.accent, 0.08));
  };
  applyPalette(palette);

  const applyQuality = (next: QualityProfile): void => {
    lampMaterial.data.twinkle = next.twinkle ? 1 : 0;
    markerMaterial.data.twinkle = next.twinkle ? 1 : 0;
    moon.castShadow = next.level !== 'low';
    const visibleWindows = Math.floor(windowCount * (next.level === 'low' ? 0.5 : 1));
    for (let i = 0; i < windowCount; i++) windowBatch.setVisibleAt(i, i < visibleWindows);
  };
  applyQuality(quality);

  // ---- Build / unbuild motion ----------------------------------------------------------------------------
  const springs = new BuildSprings(length);
  let builtCount = 0;
  let ghostHigh = Math.min(length, GHOST_WINDOW);
  let trackedCursor = 0;

  const writeProp = (prop: PropSpec, slot: number, rise: number): void => {
    const building = buildings[prop.building];
    const scaled = Math.max(0.001, prop.height * rise);
    propBatch.setMatrixAt(
      slot,
      frame.matrix.identity().compose(
        { x: building.x, y: building.height * rise + scaled / 2, z: building.z },
        radialRotation.setFromAxisAngle(upAxis, building.rotation),
        { x: Math.max(0.001, building.width * prop.footprint), y: scaled, z: Math.max(0.001, building.depth * prop.footprint) },
      ),
    );
    propBatch.setVisibleAt(slot, rise > 0.5);
  };

  const writeBuilding = (index: number, rise: number): void => {
    const building = buildings[index];
    const scaled = Math.max(0.001, building.height * rise);
    buildingBatch.setMatrixAt(
      index,
      frame.matrix.identity().compose(
        { x: building.x, y: scaled / 2, z: building.z },
        radialRotation.setFromAxisAngle(upAxis, building.rotation),
        { x: building.width, y: scaled, z: building.depth },
      ),
    );
    buildingBatch.setVisibleAt(index, rise > 0.004);
    const slot = propSlot[index];
    if (slot >= 0) writeProp(props[slot], slot, rise);
    const crown = crowns[index];
    if (crown) {
      crown.visible = rise > 0.6;
      crown.position.set(building.x, building.height * rise + 0.25, building.z);
      const glow = crownGlows[index];
      if (glow) {
        glow.visible = crown.visible;
        glow.position.set(building.x, building.height * rise + 0.5, building.z);
      }
    }
  };

  const syncBuilt = (cursor: number, instant: boolean): void => {
    const next = Math.max(0, Math.min(length, Math.floor(cursor) + 1));
    const silent = instant || Math.abs(cursor - trackedCursor) > SILENT_SEEK_DAYS;
    trackedCursor = cursor;
    if (next !== builtCount) {
      if (silent) {
        const from = Math.min(next, builtCount);
        const to = Math.max(next, builtCount);
        for (let i = from; i < to; i++) {
          springs.settle(i, i < next ? 1 : 0);
          writeBuilding(i, i < next ? 1 : 0);
          ghostBatch.setVisibleAt(i, i >= next && i < next + GHOST_WINDOW);
        }
      } else if (next > builtCount) {
        for (let i = builtCount; i < next; i++) {
          springs.setTarget(i, 1);
          ghostBatch.setVisibleAt(i, false);
        }
      } else {
        for (let i = next; i < builtCount; i++) {
          springs.setTarget(i, 0);
          ghostBatch.setVisibleAt(i, true);
        }
      }
      builtCount = next;
    }
    // Keep the ghost window sliding just ahead of the cursor.
    const high = Math.min(length, next + GHOST_WINDOW);
    if (high !== ghostHigh) {
      for (let i = Math.min(high, ghostHigh); i < Math.max(high, ghostHigh); i++) {
        ghostBatch.setVisibleAt(i, i >= next && i < high);
      }
      ghostHigh = high;
    }
  };

  const update = (context: WorldContext): void => {
    syncBuilt(context.cursor, context.instant);
    springs.step(context.instant ? 0 : context.dt, writeBuilding);

    windowMaterial.data.cursor = context.cursor;
    ghostMaterial.data.cursor = context.cursor;
    markerMaterial.data.cursor = context.cursor;
    const progress = length > 1 ? Math.max(0, Math.min(1, context.cursor / (length - 1))) : 0;
    districtMaterial.data.progress = progress;
    progressMaterial.data.progress = progress;

    cityPositionAt(layout, context.cursor, scratchPoint);
    const bob = Math.sin(context.time * 2.6) * 0.07;
    drone.position.set(scratchPoint.x, scratchPoint.y + bob, scratchPoint.z);
    droneGlow.position.set(scratchPoint.x, scratchPoint.y + bob, scratchPoint.z);
    droneLight.position.set(scratchPoint.x, scratchPoint.y + 0.4, scratchPoint.z);
    const pulse = 1 + Math.sin(context.time * 3.1) * 0.05;
    drone.scale.set(pulse, pulse, pulse);
    droneGlow.height = 0.92 * pulse;
  };

  // ---- Picking: exact ray-vs-box against the buildings that stand -----------------------------
  const pick = (origin: { x: number; y: number; z: number }, direction: { x: number; y: number; z: number }): number => {
    let best = -1;
    let bestDistance = Infinity;
    for (let i = 0; i < length; i++) {
      if (springs.target(i) !== 1 || springs.value[i] < 0.5) continue;
      const building = buildings[i];
      const rise = Math.max(0.001, building.height * Math.min(1, springs.value[i]));
      const bounds: [number, number, number, number][] = [
        [origin.x - building.x, direction.x, -building.width / 2, building.width / 2],
        [origin.y, direction.y, 0, rise],
        [origin.z - building.z, direction.z, -building.depth / 2, building.depth / 2],
      ];
      let near = 0;
      let far = Infinity;
      let hit = true;
      for (const [start2, delta, low, high] of bounds) {
        if (Math.abs(delta) < 1e-9) {
          if (start2 < low || start2 > high) {
            hit = false;
            break;
          }
          continue;
        }
        const t1 = (low - start2) / delta;
        const t2 = (high - start2) / delta;
        near = Math.max(near, Math.min(t1, t2));
        far = Math.min(far, Math.max(t1, t2));
        if (near > far) {
          hit = false;
          break;
        }
      }
      if (hit && near < bestDistance) {
        bestDistance = near;
        best = i;
      }
    }
    return best;
  };

  const positionAt = (position: number, out: { x: number; y: number; z: number }): void => {
    cityPositionAt(layout, position, scratchPoint);
    out.x = scratchPoint.x;
    out.y = scratchPoint.y;
    out.z = scratchPoint.z;
  };

  const setSelection = (index: number): void => {
    if (index < 0 || index >= length) {
      selectionRing.visible = false;
      return;
    }
    const building = buildings[index];
    selectionRing.visible = true;
    selectionRing.position.set(building.x, 0.06, building.z);
    const size = Math.max(building.width, building.depth) * 2.8 + 0.6;
    selectionRing.scale.set(size, size, size);
  };

  const detailBatches: { visible: boolean }[] = [windowBatch, lampBatch, markerBatch];
  const setDetail = (visible: boolean): void => {
    for (const batch of detailBatches) batch.visible = visible;
    for (const crown of crowns) if (crown) crown.visible = visible;
    for (const glow of crownGlows) if (glow) glow.visible = visible;
    for (const glow of gateGlows) glow.visible = visible;
  };

  const lights: Light[] = [moon, fill, droneLight];

  return {
    root,
    setActive(active) {
      root.visible = active;
      for (const light of lights) light.visible = active;
    },
    update,
    applyPalette,
    applyQuality,
    pick,
    positionAt,
    setSelection,
    setDetail,
    radius: Math.max(layout.bounds.maxX - layout.bounds.minX, layout.bounds.maxZ - layout.bounds.minZ) / 2 + 4,
    dispose(): void {
      view.root.removeChild(root);
      bag.dispose();
    },
  };
}
