import { onBeforeUnmount, ref, watch, type Ref } from 'vue';
import type { ActivityDay } from '../core/activityRange';
import type { TerrainCell } from '../three/terrainModel';
import { TerrainSceneController, type TerrainSceneOptions, type TerrainView } from '../three/terrainScene';

export type { TerrainSceneOptions, TerrainView } from '../three/terrainScene';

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
  const scene = new TerrainSceneController({ canvasRef, hostRef, days, options, paused, failed, selected, tooltip });

  watch(
    days,
    () => {
      scene.dataChanged();
    },
    { flush: 'post' },
  );
  watch(options.scale, () => {
    scene.scaleChanged();
  });
  watch(options.view, (next) => {
    scene.viewChanged(next);
  });
  watch([options.locale, options.axisLabel], () => {
    scene.labelsChanged();
  });

  onBeforeUnmount(() => {
    scene.dispose();
  });

  return {
    paused,
    failed,
    selected,
    tooltip,
    toggle: () => scene.toggle(),
    reset: () => scene.reset(),
    init: () => scene.init(),
    handleKey: (event) => scene.handleKey(event),
    zoom: (delta) => scene.zoom(delta),
    replay: () => scene.replay(),
  };
}
