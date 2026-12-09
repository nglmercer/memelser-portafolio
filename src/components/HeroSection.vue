<template>
  <section id="inicio" class="hero">
    <div class="hero-copy">
      <h1>
        <span>{{ $t('headlineFirst') }}</span><br />
        <span>{{ $t('headlineSecond') }}</span><span class="dimension">{{ $t('dimension') }}<span class="period"
          >.</span></span>
      </h1>
      <p class="hero-role"><span>{{ $t('heroRole') }}</span></p>
      <p>{{ $t('intro') }}</p>
      <a class="button primary" href="?view=projects" @click.prevent="goProjects">
        <span>{{ $t('explore') }}</span>
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5" width="18" height="15" rx="3" />
          <path d="M8 5V3h8v2M3 11h18M10 11v3h4v-3" />
        </svg>
      </a>
      <div class="hero-links">
        <a class="text-link" href="mailto:nglmercer@gmail.com"><span>{{ $t('emailMe') }}</span></a>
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
        <TerrainStatsCard v-if="!failed && days.length" :stats="stats" :max="terrainMax" />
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
        <TerrainControls
          v-if="!failed"
          :period="period"
          :periods="periods"
          :scale="scale"
          :view="view"
          :paused="paused"
          :is-fullscreen="isFullscreen"
          @update:period="period = $event"
          @update:scale="scale = $event"
          @update:view="view = $event"
          @toggle="toggle"
          @replay="replay"
          @reset="reset"
          @zoom="zoom"
          @fullscreen="toggleFullscreen"
        />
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
import TerrainControls from './terrain/TerrainControls.vue';
import TerrainStatsCard from './terrain/TerrainStatsCard.vue';

const props = defineProps<{ store: GithubStore }>();
const emit = defineEmits<{ (e: 'projects'): void }>();
const { locale, t } = useI18n();

const canvasRef = ref<HTMLCanvasElement | null>(null);
const hostRef = ref<HTMLElement | null>(null);
const stageRef = ref<HTMLElement | null>(null);
const period = ref('recent');
const scale = ref<HeightScale>('linear');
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
