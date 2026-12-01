<template>
  <div class="terrain-controls" :class="{ 'terrain-controls-open': open }">
    <div v-show="open" id="terrain-controls-panel" class="terrain-controls-panel">
      <div class="terrain-control-group terrain-control-period">
        <span class="terrain-control-label">{{ $t('terrainPeriod') }}</span>
        <label class="terrain-select-wrap">
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="5" width="18" height="16" rx="3" />
            <path d="M7 3v4M17 3v4M3 11h18" />
          </svg>
          <select :value="period" :aria-label="String($t('terrainPeriod'))" @change="updatePeriod">
            <option v-for="option in periods" :key="option" :value="option">
              {{ option === 'recent' ? $t('terrainRecent') : option }}
            </option>
          </select>
        </label>
      </div>

      <div class="terrain-control-group">
        <span class="terrain-control-label">{{ $t('terrainView') }}</span>
        <div class="terrain-control-buttons" role="group" :aria-label="String($t('terrainView'))">
          <button
            type="button"
            class="terrain-tool"
            :aria-pressed="view === 'iso'"
            :aria-label="String($t('terrainView3d'))"
            :data-tooltip="String($t('terrainView3d'))"
            @click="setView('iso')"
          >
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path
                d="M12 3 21 8l-9 5-9-5zM4 12l8 4 8-4M4 16l8 4 8-4"
              /></svg>
          </button>
          <button
            type="button"
            class="terrain-tool"
            :aria-pressed="view === 'top'"
            :aria-label="String($t('terrainViewTop'))"
            :data-tooltip="String($t('terrainViewTop'))"
            @click="setView('top')"
          >
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2" /><path
                d="M4 10h16M10 4v16"
              /></svg>
          </button>
          <button
            type="button"
            class="terrain-tool"
            :aria-pressed="view === 'side'"
            :aria-label="String($t('terrainViewSide'))"
            :data-tooltip="String($t('terrainViewSide'))"
            @click="setView('side')"
          >
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path
                d="M4 19h16M6 19v-7M10 19V6M14 19v-9M18 19V9"
              /></svg>
          </button>
        </div>
      </div>

      <div class="terrain-control-group">
        <span class="terrain-control-label">{{ $t('terrainScaleLabel') }}</span>
        <div class="terrain-control-buttons">
          <button
            type="button"
            class="terrain-tool"
            :aria-label="String(scaleText)"
            :data-tooltip="String(scaleText)"
            @click="cycleScale"
          >
            <span class="terrain-scale-glyph" aria-hidden="true">{{ scaleGlyph }}</span>
          </button>
        </div>
      </div>

      <div class="terrain-control-group">
        <span class="terrain-control-label">{{ $t('terrainCamera') }}</span>
        <div class="terrain-control-buttons">
          <button
            type="button"
            class="terrain-tool"
            :aria-label="String($t('terrainZoomIn'))"
            :data-tooltip="String($t('terrainZoomIn'))"
            @click="emit('zoom', 0.82)"
          >
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path
                d="m16.5 16.5 4 4M11 8v6M8 11h6"
              /></svg>
          </button>
          <button
            type="button"
            class="terrain-tool"
            :aria-label="String($t('terrainZoomOut'))"
            :data-tooltip="String($t('terrainZoomOut'))"
            @click="emit('zoom', 1.22)"
          >
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path
                d="m16.5 16.5 4 4M8 11h6"
              /></svg>
          </button>
          <button
            type="button"
            class="terrain-tool"
            :aria-label="String(isFullscreen ? $t('terrainExitFullscreen') : $t('terrainFullscreen'))"
            :data-tooltip="String(isFullscreen ? $t('terrainExitFullscreen') : $t('terrainFullscreen'))"
            @click="emit('fullscreen')"
          >
            <svg v-if="isFullscreen" class="icon" viewBox="0 0 24 24" aria-hidden="true"><path
                d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"
              /></svg>
            <svg v-else class="icon" viewBox="0 0 24 24" aria-hidden="true"><path
                d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
              /></svg>
          </button>
        </div>
      </div>

      <div class="terrain-control-group">
        <span class="terrain-control-label">{{ $t('terrainActions') }}</span>
        <div class="terrain-control-buttons">
          <button
            type="button"
            class="terrain-tool"
            :aria-label="String($t('terrainReplay'))"
            :data-tooltip="String($t('terrainReplay'))"
            @click="emit('replay')"
          >
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v6h6M4 11a8 8 0 1 1 1.5 6" /></svg>
          </button>
          <button
            type="button"
            class="terrain-tool"
            :aria-label="String($t('terrainReset'))"
            :data-tooltip="String($t('terrainReset'))"
            @click="emit('reset')"
          >
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11a9 9 0 1 1 2 7M3 4v7h7" /></svg>
          </button>
          <button
            type="button"
            class="terrain-tool terrain-help"
            :aria-label="String($t('terrainHelp'))"
            :data-tooltip="String($t('terrainHint'))"
          >
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path
                d="M9.5 9a2.5 2.5 0 1 1 3.6 2.2c-.9.5-1.1 1-1.1 2M12 17h.01"
              /></svg>
          </button>
        </div>
      </div>
    </div>

    <div class="terrain-quick-actions">
      <button
        type="button"
        class="terrain-tool"
        :aria-label="String(paused ? $t('animate') : $t('pause'))"
        :data-tooltip="String(paused ? $t('animate') : $t('pause'))"
        :aria-pressed="paused"
        @click="emit('toggle')"
      >
        <svg v-if="paused" class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        <svg v-else class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" /></svg>
      </button>
      <button
        type="button"
        class="terrain-tool terrain-options-trigger"
        :aria-expanded="open"
        aria-controls="terrain-controls-panel"
        :aria-label="String($t('terrainOptions'))"
        @click="open = !open"
      >
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path
            d="M4 7h10M18 7h2M4 17h4M12 17h8M14 5v4M8 15v4"
          /></svg>
        <span>{{ $t('terrainOptions') }}</span>
        <svg class="icon terrain-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { TerrainView } from '../../composables/useTerrainScene';
import type { HeightScale } from '../../three/terrainModel';

const { scale } = defineProps<{
  period: string;
  periods: string[];
  scale: HeightScale;
  view: TerrainView;
  paused: boolean;
  isFullscreen: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:period', value: string): void;
  (e: 'update:scale', value: HeightScale): void;
  (e: 'update:view', value: TerrainView): void;
  (e: 'toggle'): void;
  (e: 'replay'): void;
  (e: 'reset'): void;
  (e: 'zoom', delta: number): void;
  (e: 'fullscreen'): void;
}>();

const open = ref(false);
const { t } = useI18n();
const scaleOrder: HeightScale[] = ['linear', 'sqrt', 'log'];
const scaleKeys: Record<HeightScale, string> = {
  sqrt: 'terrainScaleSqrt',
  linear: 'terrainScaleLinear',
  log: 'terrainScaleLog',
};
const scaleGlyphs: Record<HeightScale, string> = {
  sqrt: '√x',
  linear: '1:1',
  log: 'log',
};
const scaleText = computed(() => String(t(scaleKeys[scale])));
const scaleGlyph = computed(() => scaleGlyphs[scale]);

function updatePeriod(event: Event): void {
  emit('update:period', (event.target as HTMLSelectElement).value);
}

function setView(value: TerrainView): void {
  emit('update:view', value);
}

function cycleScale(): void {
  const index = scaleOrder.indexOf(scale);
  emit('update:scale', scaleOrder[(index + 1) % scaleOrder.length]);
}
</script>
