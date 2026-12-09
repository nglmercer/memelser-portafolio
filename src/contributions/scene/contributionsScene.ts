import { ref, type Ref } from 'vue';
import type { Ticker, Texture } from 'pixi.js';
import type { ActivityDay } from '../../core/activityRange';
import { buildActivityModel, computeHistogram, type ActivityModel } from '../core/model';
import { sampleTimeline, TimelineClock, TIMELINE_BASE_RATE, type TimelineSample } from '../core/timeline';
import { buildGalaxyLayout, type GalaxyLayout } from '../procedural/galaxy';
import { buildCityLayout, cityCameraAnchorAt, type CityLayout } from '../procedural/city';
import { ThemePalette, type Palette } from './palette';
import { QualityMonitor, type QualityProfile } from './quality';
import { bootstrapPixi, makeGlowTexture, linearToHex, type BootstrappedPixi } from './pixiBootstrap';
import { CameraRig, type FollowAnchor } from './cameraRig';
import { SceneInput } from './input';
import { LabelLayer, type LabelDef } from './labels';
import { buildGalaxyWorld } from './worlds/galaxyWorld';
import { buildCityWorld } from './worlds/cityWorld';
import type { WorldHandle } from './worlds/shared';
import { rgbToHex } from './worlds/shared';

/**
 * ContributionsScene — the controller of the contribution cosmos.
 *
 * Owns the pixi application, both procedural worlds, the timeline clock, the
 * camera rig, input, labels and adaptive quality. The Vue layer only talks to
 * the reactive surface of the facade.
 *
 * One rule makes forward and reverse playback identical in quality: nothing
 * here stores animation state of its own. Every visual is a pure function of
 * the timeline position (plus the wall clock for twinkle), so scrubbing
 * backwards simply evaluates an earlier moment.
 */

export type CosmosWorld = 'galaxy' | 'city';
export type CameraMode = 'orbit' | 'follow';
export type PlayDirection = 1 | -1;

export interface SelectionInfo {
  index: number;
  date: string;
  count: number;
  level: number;
}

/** Static facts about the dataset, for the transport UI. */
export interface SceneMeta {
  length: number;
  total: number;
  firstDate: string;
  lastDate: string;
  years: { key: string; start: number; end: number; count: number }[];
  /** Contribution totals per time bucket, normalised to 0..1. */
  histogram: Float32Array;
}

export interface ContributionsSceneOptions {
  /** Start settled on the final frame and skip time-based motion. */
  reducedMotion: boolean;
}

export interface ContributionsScene {
  ready: Ref<boolean>;
  failed: Ref<boolean>;
  backend: Ref<string>;
  cursor: Ref<number>;
  playing: Ref<boolean>;
  direction: Ref<PlayDirection>;
  rate: Ref<number>;
  world: Ref<CosmosWorld>;
  cameraMode: Ref<CameraMode>;
  sample: Ref<TimelineSample>;
  selected: Ref<SelectionInfo | null>;
  tooltip: Ref<{ x: number; y: number } | null>;
  introPlaying: Ref<boolean>;
  frameQuality: Ref<string>;
  readonly meta: SceneMeta;

  play(direction?: PlayDirection): void;
  pause(): void;
  toggle(): void;
  seek(index: number): void;
  /** Starts an inertial glide (days per second) from a scrubber fling. */
  fling(velocity: number): void;
  nudge(days: number): void;
  jumpYear(direction: 1 | -1): void;
  cycleRate(): void;
  setWorld(world: CosmosWorld): void;
  setCameraMode(mode: CameraMode): void;
  zoom(factor: number): void;
  replayIntro(): void;
  resetView(): void;
  setReducedMotion(reduced: boolean): void;
  clearSelection(): void;
  handleKey(event: KeyboardEvent): void;
  dispose(): void;
}

const INTRO_RATE_GALAXY = 150;
const INTRO_RATE_CITY = 48;
/** Zoom wheel gain: deltaY 100 → factor ≈ 1.2. */
const WHEEL_ZOOM_GAIN = 0.0018;
/** Horizontal wheel: pixels of trackpad travel → days. */
const WHEEL_SCRUB_DAYS_PER_PIXEL = 0.08;
/** City follow camera: pixels of drag → days. */
const FOLLOW_DRAG_DAYS_PER_PIXEL = 0.22;
const RATE_PRESETS = [TIMELINE_BASE_RATE, 24, 48, 96];
const GALAXY_POSE = { azimuth: 0.85, polar: 1.04 };
const CITY_OVERVIEW_POSE = { azimuth: 2.05, polar: 0.84 };

export async function createContributionsScene(
  host: HTMLElement,
  days: readonly ActivityDay[],
  options: ContributionsSceneOptions,
): Promise<ContributionsScene> {
  // ---- Reactive surface -----------------------------------------------------
  const ready = ref(false);
  const failed = ref(false);
  const backend = ref('');
  const cursor = ref(0);
  const playing = ref(false);
  const direction = ref<PlayDirection>(1);
  const rate = ref(TIMELINE_BASE_RATE);
  const world = ref<CosmosWorld>('galaxy');
  const cameraMode = ref<CameraMode>('orbit');
  const sample = ref<TimelineSample>(sampleTimeline(buildActivityModel(days), 0));
  const selected = ref<SelectionInfo | null>(null);
  const tooltip = ref<{ x: number; y: number } | null>(null);
  const introPlaying = ref(false);
  const frameQuality = ref('high');

  // ---- Pure layer -----------------------------------------------------------
  const model: ActivityModel = buildActivityModel(days);
  const clock = new TimelineClock(model.length);
  const palette = new ThemePalette();
  const qualityMonitor = new QualityMonitor();
  qualityMonitor.start(QualityMonitor.initialLevel());
  const galaxyLayout: GalaxyLayout = buildGalaxyLayout(model);
  const cityLayout: CityLayout = buildCityLayout(model);
  const meta: SceneMeta = {
    length: model.length,
    total: model.total,
    firstDate: model.days[0]?.date ?? '',
    lastDate: model.days[model.length - 1]?.date ?? '',
    years: model.years.map((span) => ({ key: span.key, start: span.start, end: span.end, count: span.count })),
    histogram: computeHistogram(model),
  };  let reducedMotion = options.reducedMotion;

  // ---- Mutable engine state --------------------------------------------------
  let pixiBoot: BootstrappedPixi | null = null;
  let glowTexture: Texture | null = null;
  let backdrop: import('pixi.js').Container | null = null;
  let backdropGlows: import('pixi.js').Sprite[] = [];
  let rig: CameraRig | null = null;
  let labels: LabelLayer | null = null;
  let input: SceneInput | null = null;
  let galaxyWorld: WorldHandle | null = null;
  let cityWorld: WorldHandle | null = null;
  let paletteDetach: (() => void) | null = null;
  let resizeHandler: (() => void) | null = null;
  let visibilityObserver: IntersectionObserver | null = null;
  let documentListener: (() => void) | null = null;
  let tickerCallback: ((ticker: Ticker) => void) | null = null;
  let disposed = false;
  let sceneTime = 0;
  let lastRenderedIndex = -1;

  const focusPoint = { x: 0, y: 0, z: 0 };
  const scratchPointer = { x: 0, y: 0 };

  const activeWorld = (): WorldHandle | null => (world.value === 'galaxy' ? galaxyWorld : cityWorld);

  // ---- Camera helpers ---------------------------------------------------------
  const galaxyFitDistance = (): number => {
    const halfFov = Math.tan(((rig?.getFov() ?? 50) * Math.PI) / 360);
    // Fit the disk's bounding sphere in the smaller viewport axis.
    const aspect = (pixiBoot?.view.width ?? 1) / Math.max(1, pixiBoot?.view.height ?? 1);
    const halfFovHoriz = Math.atan(Math.tan(halfFov) * aspect);
    return Math.max(7, galaxyLayout.radius / Math.sin(Math.min(halfFov, halfFovHoriz)) * 0.92);
  };

  const fitGalaxy = (instant: boolean): void => {
    if (!rig) return;
    rig.setBounds({ minDistance: galaxyLayout.radius * 0.35, maxDistance: galaxyLayout.radius * 3.6 });
    const pose = { ...GALAXY_POSE, distance: galaxyFitDistance() };
    const center = { x: 0, y: 0.2, z: 0 };
    rig.orbitAround(center, pose);
    if (instant) rig.snap(pose, center);
    else rig.flyTo(pose, center);
  };

  const followAnchor = (position: number, out: FollowAnchor): void => {
    cityCameraAnchorAt(cityLayout, position, out);
  };

  /** Applies the camera setup that fits the current world + mode. */
  const syncDetailLevel = (): void => {
    cityWorld?.setDetail?.(cameraMode.value === "follow");
  };

  const applyCameraForContext = (instant = false): void => {
    if (!rig) return;
    if (world.value === 'galaxy') {
      cameraMode.value = 'orbit';
      rig.setFov(50);
      fitGalaxy(instant);
      rig.startDrift(reducedMotion ? 0 : 0.045);
    } else if (cameraMode.value === 'follow') {
      rig.setFov(58);
      rig.follow(followAnchor, clock.position);
    } else {
      rig.setFov(50);
      const spanX = cityLayout.bounds.maxX - cityLayout.bounds.minX;
      const spanZ = cityLayout.bounds.maxZ - cityLayout.bounds.minZ;
      const distance = Math.max(60, Math.max(spanX, spanZ) * 1.42);
      rig.setBounds({ minDistance: 14, maxDistance: Math.max(230, Math.max(spanX, spanZ) * 2.2) });
      const pose = { ...CITY_OVERVIEW_POSE, distance };
      const center = { x: 0, y: 0.8, z: 0 };
      rig.orbitAround(center, pose);
      if (instant) rig.snap(pose, center);
      else rig.flyTo(pose, center);
    }
  };

  // ---- Labels -----------------------------------------------------------------
  const rebuildLabels = (): void => {
    if (!labels) return;
    const defs: LabelDef[] = [];
    if (world.value === 'galaxy') {
      for (const gate of galaxyLayout.yearGates) {
        defs.push({ id: `y-${gate.key}`, text: gate.key, x: gate.labelX, y: gate.labelY + 0.42, z: gate.labelZ, kind: 'year', reveal: gate.index });
      }
    } else {
      for (const gate of cityLayout.gates) {
        defs.push({ id: `y-${gate.key}`, text: gate.key, x: gate.labelX, y: gate.labelY, z: gate.labelZ, kind: 'year', reveal: gate.index });
      }
    }
    labels.setLabels(defs);
  };

  // ---- World switching ----------------------------------------------------------
  const buildWorld = (next: CosmosWorld): WorldHandle | null => {
    if (!pixiBoot || !glowTexture) return null;
    const scene = { pixi: pixiBoot.pixi, pixi3d: pixiBoot.pixi3d, view: pixiBoot.view, glowTexture };
    return next === 'galaxy'
      ? buildGalaxyWorld(scene, model, galaxyLayout, palette.current, qualityMonitor.profile)
      : buildCityWorld(scene, model, cityLayout, palette.current, qualityMonitor.profile);
  };

  const setWorldInternal = (next: CosmosWorld, instant: boolean): void => {
    if (next === 'city' && !cityWorld) cityWorld = buildWorld('city');
    if (next === 'galaxy' && !galaxyWorld) galaxyWorld = buildWorld('galaxy');
    world.value = next;
    const active = next === 'galaxy' ? galaxyWorld : cityWorld;
    const inactive = next === 'galaxy' ? cityWorld : galaxyWorld;
    active?.setActive(true);
    inactive?.setActive(false);
    if (next === 'city' && instant) cameraMode.value = 'follow';
    rebuildLabels();
    applyCameraForContext(instant);
  };

  // ---- Selection ------------------------------------------------------------------
  const clearSelectionInternal = (): void => {
    if (!selected.value && !tooltip.value) return;
    selected.value = null;
    tooltip.value = null;
    galaxyWorld?.setSelection(-1);
    cityWorld?.setSelection(-1);
  };

  const selectIndex = (index: number): void => {
    if (index < 0 || index >= model.length) {
      clearSelectionInternal();
      return;
    }
    const day = model.days[index];
    selected.value = { index, date: day.date, count: day.count, level: day.level };
    galaxyWorld?.setSelection(index);
    cityWorld?.setSelection(index);
  };

  const pickAt = (clientX: number, clientY: number): void => {
    if (!pixiBoot) return;
    const rect = pixiBoot.app.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    scratchPointer.x = clientX - rect.left;
    scratchPointer.y = clientY - rect.top;
    const ray = pixiBoot.view.screenToRay(scratchPointer);
    const handle = activeWorld();
    if (!handle) return;
    const hit = handle.pick(ray.origin, ray.direction);
    if (hit >= 0) selectIndex(hit);
    else clearSelectionInternal();
  };

  // ---- Intro -------------------------------------------------------------------
  const finishIntro = (): void => {
    if (!introPlaying.value) return;
    introPlaying.value = false;
    clock.rate = rate.value;
    rig?.stopDrift();
  };

  const replayIntroInternal = (): void => {
    if (model.length < 2 || reducedMotion) return;
    clearSelectionInternal();
    clock.seek(0);
    clock.rate = world.value === 'city' ? INTRO_RATE_CITY : INTRO_RATE_GALAXY;
    introPlaying.value = true;
    clock.play(1);
    direction.value = 1;
  };

  const applyReducedMotion = (): void => {
    finishIntro();
    if (reducedMotion) {
      clock.pause();
      rig?.stopDrift();
    }
  };

  // ---- Quality ------------------------------------------------------------------
  const qualityProfile = (): QualityProfile => {
    const profile = qualityMonitor.profile;
    return reducedMotion && profile.twinkle ? { ...profile, twinkle: false } : profile;
  };

  const applyQualityProfile = (profile: QualityProfile): void => {
    frameQuality.value = profile.level;
    galaxyWorld?.applyQuality(qualityProfile());
    cityWorld?.applyQuality(qualityProfile());
    if (pixiBoot) {
      const base = Math.min(window.devicePixelRatio || 1, 2);
      pixiBoot.app.renderer.resolution = Math.max(0.75, base * profile.resolutionScale);
      if (pixiBoot.bloom) pixiBoot.bloom.enabled = profile.bloom;
    }
  };

  // ---- Backdrop: 2D glows behind the 3D view ---------------------------------------
  const layoutBackdrop = (): void => {
    if (!pixiBoot) return;
    const { width, height } = pixiBoot.app.screen;
    const [a, b, c] = backdropGlows;
    if (a) {
      a.position.set(width * 0.18, height * 0.12);
      a.width = Math.max(width, height) * 1.25;
      a.height = a.width;
    }
    if (b) {
      b.position.set(width * 0.88, height * 0.9);
      b.width = Math.max(width, height) * 1.1;
      b.height = b.width;
    }
    if (c) {
      c.position.set(width * 0.62, height * 0.3);
      c.width = Math.max(width, height) * 0.7;
      c.height = c.width;
    }
  };

  const tintBackdrop = (next: Palette): void => {
    const [a, b, c] = backdropGlows;
    if (a) a.tint = rgbToHex(next.accentCool);
    if (b) b.tint = rgbToHex(next.accent);
    if (c) c.tint = rgbToHex(next.line);
  };

  // ---- Per-frame update ----------------------------------------------------------
  const updateFrame = (dtMs: number): void => {
    if (disposed || !pixiBoot || !rig) return;
    const dt = Math.min(0.1, Math.max(0.0001, dtMs / 1000));
    if (!reducedMotion) sceneTime += dt;
    qualityMonitor.sample(dtMs);

    clock.update(dt);
    if (introPlaying.value && clock.atEnd) {
      introPlaying.value = false;
      clock.rate = rate.value;
      rig.stopDrift();
      clock.pause();
    }

    cursor.value = clock.position;
    playing.value = clock.playing;
    direction.value = clock.direction;

    const index = Math.floor(clock.position);
    if (index !== lastRenderedIndex) {
      lastRenderedIndex = index;
      sample.value = sampleTimeline(model, clock.position);
    }

    const context = {
      cursor: clock.position,
      time: sceneTime,
      dt,
      instant: reducedMotion,
      palette: palette.current,
      quality: qualityMonitor.profile,
    };
    // Update the follow position before the camera so the rig never lags a frame.
    if (world.value === 'city' && cameraMode.value === 'follow') rig.setFollowPosition(clock.position);
    activeWorld()?.update(context);
    rig.update(dt);
    labels?.update(clock.position);

    if (selected.value) {
      activeWorld()?.positionAt(selected.value.index, focusPoint);
      const point = pixiBoot.view.worldToScreen(focusPoint);
      tooltip.value = point ? { x: point.x, y: point.y } : null;
    }
  };

  // ---- Facade ---------------------------------------------------------------------
  const facade: ContributionsScene = {
    ready,
    failed,
    backend,
    cursor,
    playing,
    direction,
    rate,
    world,
    cameraMode,
    sample,
    selected,
    tooltip,
    introPlaying,
    frameQuality,
    meta,
    play(direction) {
      finishIntro();
      clock.play(direction ?? clock.direction);
      playing.value = clock.playing;
      this.direction.value = clock.direction;
    },
    pause() {
      clock.pause();
      playing.value = false;
    },
    toggle() {
      finishIntro();
      playing.value = clock.toggle();
      facade.direction.value = clock.direction;
    },
    seek(index) {
      finishIntro();
      clock.seek(index);
      cursor.value = clock.position;
      lastRenderedIndex = -1;
    },
    fling(velocity) {
      finishIntro();
      clock.fling(velocity);
    },
    nudge(deltaDays) {
      finishIntro();
      clock.nudge(deltaDays);
      cursor.value = clock.position;
      lastRenderedIndex = -1;
    },
    jumpYear(direction) {
      finishIntro();
      const spans = model.years;
      if (!spans.length) return;
      const index = Math.floor(clock.position);
      if (direction === -1) {
        const previous = [...spans].reverse().find((span) => span.start < index - 1);
        clock.seek(previous ? previous.start : 0);
      } else {
        const next = spans.find((span) => span.start > index);
        clock.seek(next ? next.start : model.length - 1);
      }
      cursor.value = clock.position;
      lastRenderedIndex = -1;
    },
    cycleRate() {
      const index = RATE_PRESETS.findIndex((preset) => preset > rate.value);
      rate.value = RATE_PRESETS[(index === -1 ? 0 : index) % RATE_PRESETS.length];
      if (!introPlaying.value) clock.rate = rate.value;
    },
    setWorld(next) {
      if (next === world.value) return;
      finishIntro();
      clearSelectionInternal();
      setWorldInternal(next, true);
    },
    setCameraMode(mode) {
      if (world.value !== 'city' || cameraMode.value === mode) return;
      cameraMode.value = mode;
      syncDetailLevel();
      applyCameraForContext(false);
    },
    zoom(factor) {
      rig?.zoomBy(factor);
    },
    replayIntro: () => replayIntroInternal(),
    resetView() {
      finishIntro();
      clearSelectionInternal();
      applyCameraForContext(false);
    },
    setReducedMotion(reduced) {
      reducedMotion = reduced;
      applyReducedMotion();
      galaxyWorld?.applyQuality(qualityProfile());
      cityWorld?.applyQuality(qualityProfile());
    },
    clearSelection: () => clearSelectionInternal(),
    handleKey: (event) => handleKeyInternal(event),
    dispose: () => disposeInternal(),
  };

  function handleKeyInternal(event: KeyboardEvent): void {
    switch (event.key) {
      case ' ':
      case 'Spacebar':
        event.preventDefault();
        facade.toggle();
        break;
      case 'ArrowLeft':
        event.preventDefault();
        facade.nudge(event.shiftKey ? -30 : -7);
        break;
      case 'ArrowRight':
        event.preventDefault();
        facade.nudge(event.shiftKey ? 30 : 7);
        break;
      case 'ArrowUp':
        event.preventDefault();
        facade.jumpYear(-1);
        break;
      case 'ArrowDown':
        event.preventDefault();
        facade.jumpYear(1);
        break;
      case 'Home':
        event.preventDefault();
        facade.seek(0);
        break;
      case 'End':
        event.preventDefault();
        facade.seek(model.length - 1);
        break;
      case '+':
      case '=':
        event.preventDefault();
        rig?.zoomBy(0.84);
        break;
      case '-':
      case '_':
        event.preventDefault();
        rig?.zoomBy(1.19);
        break;
      case 'r':
      case 'R':
        facade.play(clock.playing && clock.direction === -1 ? 1 : -1);
        break;
      case 'g':
      case 'G':
        facade.setWorld('galaxy');
        break;
      case 'c':
      case 'C':
        facade.setWorld('city');
        break;
      case 'Escape':
        clearSelectionInternal();
        break;
      default:
        break;
    }
  }

  function disposeInternal(): void {
    if (disposed) return;
    disposed = true;
    input?.detach();
    paletteDetach?.();
    visibilityObserver?.disconnect();
    if (documentListener) document.removeEventListener('visibilitychange', documentListener);
    if (pixiBoot && resizeHandler) pixiBoot.app.renderer.off('resize', resizeHandler);
    if (pixiBoot && tickerCallback) pixiBoot.app.ticker.remove(tickerCallback);
    galaxyWorld?.dispose();
    cityWorld?.dispose();
    galaxyWorld = null;
    cityWorld = null;
    labels?.dispose();
    labels = null;
    backdrop?.destroy({ children: true });
    backdrop = null;
    glowTexture?.destroy(true);
    glowTexture = null;
    pixiBoot?.destroy();
    pixiBoot = null;
    rig = null;
  }

  // ---- Init ---------------------------------------------------------------------
  try {
    if (model.length === 0) throw new Error('No contribution history to render');

    pixiBoot = await bootstrapPixi({
      host,
      background: hexString(linearToHex(palette.current.bg)),
    });
    if (disposed) {
      disposeInternal();
      return facade;
    }
    backend.value = pixiBoot.backend;
    glowTexture = makeGlowTexture(pixiBoot.pixi);

    // Backdrop glows sit on the stage before the view, so the 3D draws over them.
    backdrop = new pixiBoot.pixi.Container({ label: 'cosmos-backdrop' });
    for (const [alpha, tint] of [
      [0.16, 0xffffff],
      [0.1, 0xffffff],
      [0.12, 0xffffff],
    ] as const) {
      const sprite = new pixiBoot.pixi.Sprite({ texture: glowTexture, alpha, tint, blendMode: 'add', anchor: 0.5 });
      backdrop.addChild(sprite);
      backdropGlows.push(sprite);
    }
    layoutBackdrop();
    tintBackdrop(palette.current);
    pixiBoot.app.stage.addChild(backdrop);

    rig = new CameraRig(pixiBoot.view, { damping: 5, minPolar: 0.18, maxPolar: Math.PI / 2 - 0.05 });
    rig.setFov(50);
    labels = new LabelLayer(pixiBoot.app.stage, pixiBoot.view, palette.current);

    setWorldInternal('galaxy', true);
    applyQualityProfile(qualityMonitor.profile);

    input = new SceneInput(pixiBoot.app.canvas, {
      onTap: (x, y) => pickAt(x, y),
      onDrag: (dx, dy) => {
        finishIntro();
        if (world.value === 'city' && cameraMode.value === 'follow') {
          // Swiping the street travels through time.
          facade.nudge(-dx * FOLLOW_DRAG_DAYS_PER_PIXEL);
        } else {
          rig?.orbitDelta(dx, dy);
        }
      },
      onPinch: (scale) => rig?.zoomBy(Math.max(0.6, Math.min(1.6, scale))),
      onWheelZoom: (deltaY) => {
        finishIntro();
        rig?.zoomBy(Math.exp(deltaY * WHEEL_ZOOM_GAIN));
      },
      onWheelScrub: (deltaX) => {
        finishIntro();
        clock.playing = false;
        facade.nudge(-deltaX * WHEEL_SCRUB_DAYS_PER_PIXEL);
      },
      onDoubleTap: () => facade.resetView(),
      onAnyInteraction: () => finishIntro(),
    });
    input.attach();

    paletteDetach = palette.attach((next) => {
      galaxyWorld?.applyPalette(next);
      cityWorld?.applyPalette(next);
      labels?.applyPalette(next);
      tintBackdrop(next);
      if (pixiBoot) {
        pixiBoot.app.renderer.background.color = linearToHex(next.bg);
        pixiBoot.view.environment = {
          skyColor: rgbToHex(mixForSky(next)),
          groundColor: linearToHex(next.bg),
          intensity: 0.9,
        };
      }
    });
    pixiBoot.app.renderer.background.color = linearToHex(palette.current.bg);
    pixiBoot.view.environment = {
      skyColor: rgbToHex(mixForSky(palette.current)),
      groundColor: linearToHex(palette.current.bg),
      intensity: 0.9,
    };
    // Distance haze: the far street and the galaxy's rim dissolve into the base.
    pixiBoot.view.fog = { type: 'exp2', color: linearToHex(palette.current.bg), density: 0.0115 };

    tickerCallback = (ticker) => updateFrame(ticker.deltaMS);
    pixiBoot.app.ticker.add(tickerCallback);

    resizeHandler = () => {
      layoutBackdrop();
      if (world.value === 'galaxy') fitGalaxy(true);
    };
    pixiBoot.app.renderer.on('resize', resizeHandler);

    // Pause rendering when off-screen or while the tab is hidden.
    const setTickerRunning = (running: boolean): void => {
      if (!pixiBoot || disposed) return;
      if (running && !document.hidden) pixiBoot.app.ticker.start();
      else pixiBoot.app.ticker.stop();
    };
    visibilityObserver = new IntersectionObserver((entries) => setTickerRunning(entries[0]?.isIntersecting ?? true), {
      threshold: 0.02,
    });
    visibilityObserver.observe(host);
    documentListener = () => setTickerRunning(true);
    document.addEventListener('visibilitychange', documentListener);

    // Re-rasterise labels once the web fonts are in (Pixi bakes Text at creation).
    void document.fonts?.ready.then(() => {
      if (!disposed) rebuildLabels();
    });

    ready.value = true;
    if (reducedMotion) clock.seek(model.length - 1);
    else replayIntroInternal();
    return facade;
  } catch (error) {
    console.error('Contributions scene failed to initialize', error);
    failed.value = true;
    disposeInternal();
    return facade;
  }
}

function hexString(hexNumber: number): string {
  return `#${hexNumber.toString(16).padStart(6, '0')}`;
}

/** Hemisphere sky: the accent breathed into the base colour. */
function mixForSky(palette: Palette): [number, number, number] {
  const k = 0.22;
  return [palette.bg[0] + (palette.accent[0] - palette.bg[0]) * k, palette.bg[1] + (palette.accent[1] - palette.bg[1]) * k, palette.bg[2] + (palette.accent[2] - palette.bg[2]) * k];
}
