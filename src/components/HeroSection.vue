<template>
  <section id="inicio" class="hero">
    <div class="hero-copy">
      <h1>
        <span>{{ $t('headlineFirst') }}</span><br />
        <span>{{ $t('headlineSecond') }}</span><span class="dimension">{{ $t('dimension') }}<span class="period"
          >.</span></span>
      </h1>
      <p>{{ $t('intro') }}</p>
      <a class="button primary" href="?view=projects" @click.prevent="goProjects">
        <span>{{ $t('explore') }}</span>
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5" width="18" height="15" rx="3" />
          <path d="M8 5V3h8v2M3 11h18M10 11v3h4v-3" />
        </svg>
      </a>
      <div class="hero-links">
        <router-link class="text-link" to="/cv"><span>{{ $t('cvViewCv') }}</span></router-link>
        <a class="text-link" href="https://github.com/nglmercer" target="_blank" rel="noopener noreferrer">
          <span>{{ $t('github') }}</span>
        </a>
      </div>
    </div>
    <div ref="stageRef" class="hero-visual terrain-stage">
      <div ref="hostRef" class="terrain-surface" :class="{ 'terrain-unavailable': failed }">
        <canvas
          v-show="!failed"
          id="terrain"
          ref="canvasRef"
          width="640"
          height="640"
          tabindex="0"
          role="img"
          :aria-label="String($t('terrainLabel'))"
          aria-describedby="terrain-interaction-hint"
          @keydown="handleKey"
        ></canvas>
        <div v-if="!failed && days.length" class="terrain-hud" aria-live="polite">
          <span class="terrain-stat terrain-stat-total">
            <strong>{{ formatNumber(stats.total) }}</strong>
            <small>{{ $t('terrainAxis') }}</small>
          </span>
          <span class="terrain-stat">
            <strong>{{ formatNumber(stats.activeDays) }}</strong>
            <small>{{ $t('terrainActiveDays') }}</small>
          </span>
          <span v-if="stats.best" class="terrain-stat terrain-stat-best">
            <strong>{{ formatShortDate(stats.best.date) }} · {{ formatNumber(stats.best.count) }}</strong>
            <small>{{ $t('terrainBestDay') }}</small>
          </span>
          <span class="terrain-stat terrain-stat-streak">
            <strong>{{ $t('terrainDays', { count: formatNumber(stats.currentStreak) }) }}</strong>
            <small>{{ $t('terrainStreak') }}</small>
          </span>
          <span class="terrain-stat terrain-stat-longest">
            <strong>{{ $t('terrainDays', { count: formatNumber(stats.longestStreak) }) }}</strong>
            <small>{{ $t('terrainLongestStreak') }}</small>
          </span>
        </div>
        <div v-if="!failed && days.length" class="terrain-mini-legend" aria-hidden="true">
          <span class="terrain-mini-legend-caption">{{ $t('terrainLegend') }}</span>
          <span class="terrain-mini-legend-row">
            <span>0</span>
            <i></i>
            <span>{{ formatNumber(terrainMax) }}</span>
          </span>
        </div>
        <div
          v-if="tooltip && selected"
          class="terrain-tooltip"
          :style="{ left: tooltip.x + 'px', top: tooltip.y + 'px' }"
        >
          {{ selectedText }}
        </div>
        <span id="terrain-interaction-hint" class="sr-only">{{ $t('terrainHint') }}</span>
        <span class="sr-only" aria-live="polite">{{ selectedText }}</span>
        <div v-if="failed" class="terrain-fallback">{{ $t('terrainLabel') }}</div>
        <div v-if="!failed" class="terrain-toolbar">
          <label class="terrain-select-wrap">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="5" width="18" height="16" rx="3" />
              <path d="M7 3v4M17 3v4M3 11h18" />
            </svg>
            <select v-model="period" :aria-label="String($t('terrainPeriod'))">
              <option v-for="option in periods" :key="option" :value="option">
                {{ option === 'recent' ? $t('terrainRecent') : option }}
              </option>
            </select>
          </label>
          <span class="terrain-divider" aria-hidden="true"></span>
          <button
            type="button"
            class="terrain-tool"
            :aria-label="String(paused ? $t('animate') : $t('pause'))"
            :data-tooltip="String(paused ? $t('animate') : $t('pause'))"
            :aria-pressed="paused"
            @click="toggle"
          >
            <svg v-if="paused" class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
            <svg v-else class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" /></svg>
          </button>
          <button
            type="button"
            class="terrain-tool"
            :aria-label="String($t('terrainReplay'))"
            :data-tooltip="String($t('terrainReplay'))"
            @click="replay"
          >
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v6h6M4 11a8 8 0 1 1 1.5 6" /></svg>
          </button>
          <span class="terrain-view-group" role="group" :aria-label="String($t('terrainView3d'))">
            <button
              type="button"
              class="terrain-tool"
              :aria-pressed="view === 'iso'"
              :aria-label="String($t('terrainView3d'))"
              :data-tooltip="String($t('terrainView3d'))"
              @click="view = 'iso'"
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
              @click="view = 'top'"
            >
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect
                  x="4"
                  y="4"
                  width="16"
                  height="16"
                  rx="2"
                /><path d="M4 10h16M10 4v16" /></svg>
            </button>
            <button
              type="button"
              class="terrain-tool"
              :aria-pressed="view === 'side'"
              :aria-label="String($t('terrainViewSide'))"
              :data-tooltip="String($t('terrainViewSide'))"
              @click="view = 'side'"
            >
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path
                  d="M4 19h16M6 19v-7M10 19V6M14 19v-9M18 19V9"
                /></svg>
            </button>
          </span>
          <button
            type="button"
            class="terrain-tool"
            :aria-pressed="scale === 'linear'"
            :aria-label="String($t('terrainScale'))"
            :data-tooltip="String($t('terrainScale'))"
            @click="scale = scale === 'log' ? 'linear' : 'log'"
          >
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19c5 0 5-14 16-14M4 19h16M4 19V5" /></svg>
          </button>
          <button
            type="button"
            class="terrain-tool"
            :aria-label="String($t('terrainZoomIn'))"
            :data-tooltip="String($t('terrainZoomIn'))"
            @click="zoom(0.86)"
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
            @click="zoom(1.16)"
          >
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path
                d="m16.5 16.5 4 4M8 11h6"
              /></svg>
          </button>
          <button
            type="button"
            class="terrain-tool"
            :aria-label="String($t('terrainReset'))"
            :data-tooltip="String($t('terrainReset'))"
            @click="reset"
          >
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11a9 9 0 1 1 2 7M3 4v7h7" /></svg>
          </button>
          <button
            type="button"
            class="terrain-tool"
            :aria-label="String(isFullscreen ? $t('terrainExitFullscreen') : $t('terrainFullscreen'))"
            :data-tooltip="String(isFullscreen ? $t('terrainExitFullscreen') : $t('terrainFullscreen'))"
            @click="toggleFullscreen"
          >
            <svg v-if="isFullscreen" class="icon" viewBox="0 0 24 24" aria-hidden="true"><path
                d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"
              /></svg>
            <svg v-else class="icon" viewBox="0 0 24 24" aria-hidden="true"><path
                d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
              /></svg>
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
      <div class="terrain-caption">
        <span>{{ $t('terrainTitle') }}</span>
        <span v-if="loading">· {{ $t('terrainLoading') }}</span>
        <span v-else>· {{ $t('terrainTotal', { count: totalFormatted }) }}</span>
      </div>
    </div>
    <div class="hero-bottom">
      <span><span>{{ $t('domains') }}</span></span>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useTerrainScene, type TerrainView } from '../composables/useTerrainScene';
import type { GithubStore } from '../composables/useGithub';
import { periodDays, terrainPeriods, terrainStats, type HeightScale } from '../three/terrainModel';

const props = defineProps<{ store: GithubStore }>();
const emit = defineEmits<{ (e: 'projects'): void }>();
const { locale, t } = useI18n();

const canvasRef = ref<HTMLCanvasElement | null>(null);
const hostRef = ref<HTMLElement | null>(null);
const stageRef = ref<HTMLElement | null>(null);
const period = ref('recent');
const scale = ref<HeightScale>('log');
const view = ref<TerrainView>('iso');
const isFullscreen = ref(false);
const periods = computed(() => (props.store.data.value ? terrainPeriods(props.store.data.value) : ['recent']));
const days = computed(() => (props.store.data.value ? periodDays(props.store.data.value, period.value) : []));
const loading = computed(() => props.store.loading.value);
const stats = computed(() => terrainStats(days.value));
const terrainMax = computed(() => days.value.reduce((maximum, day) => Math.max(maximum, day.count), 0));
const totalFormatted = computed(() => formatNumber(stats.value.total));
const axisLabel = computed(() => String(t('terrainAxis')));
const { paused, failed, selected, tooltip, toggle, reset, init, handleKey, zoom, replay } = useTerrainScene(
  canvasRef,
  hostRef,
  days,
  { scale, view, locale, axisLabel },
);

const selectedText = computed(() => {
  if (!selected.value) return '';
  const date = new Intl.DateTimeFormat(String(locale.value), { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(selected.value.date + 'T12:00:00Z'),
  );
  const count = formatNumber(selected.value.count);
  return `${date} · ${t('terrainDay', { count })}`;
});

function formatNumber(value: number): string {
  return new Intl.NumberFormat(String(locale.value)).format(value);
}

function formatShortDate(value: string): string {
  return new Intl.DateTimeFormat(String(locale.value), { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(value + 'T12:00:00Z'),
  );
}

function syncFullscreen(): void {
  isFullscreen.value = document.fullscreenElement === stageRef.value;
}

async function toggleFullscreen(): Promise<void> {
  if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
  else await stageRef.value?.requestFullscreen().catch(() => {});
}

onMounted(() => {
  document.addEventListener('fullscreenchange', syncFullscreen);
  init();
});

onBeforeUnmount(() => document.removeEventListener('fullscreenchange', syncFullscreen));

function goProjects(): void {
  emit('projects');
}
</script>
