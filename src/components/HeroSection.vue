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
    <div ref="stageRef" class="hero-visual cosmos-stage">
      <div
        ref="hostRef"
        class="cosmos-surface"
        :class="{ 'cosmos-unavailable': sceneFailed }"
        tabindex="0"
        role="img"
        :aria-label="String($t('cosmosLabel'))"
        aria-describedby="cosmos-interaction-hint"
        @keydown="handleKey"
      >
        <div v-if="scene && !sceneFailed" class="cosmos-overlay" :class="{ 'cosmos-overlay-idle': !uiVisible }">
          <ContributionHud :sample="sample" :meta-total="meta.total" />
          <span v-if="introPlaying" class="cosmos-intro-hint" aria-hidden="true"></span>
          <ContributionControls
            :world="world"
            :camera-mode="cameraMode"
            :is-fullscreen="isFullscreen"
            @set-world="scene.setWorld"
            @set-camera-mode="scene.setCameraMode"
            @zoom="scene.zoom"
            @reset-view="scene.resetView"
            @replay-intro="scene.replayIntro"
            @fullscreen="toggleFullscreen"
          />
          <div
            v-if="selected && tooltip"
            class="cosmos-tooltip"
            :style="{ left: tooltip.x + 'px', top: tooltip.y + 'px' }"
          >
            {{ selectedText }}
          </div>
        </div>
        <span id="cosmos-interaction-hint" class="sr-only">{{ $t('cosmosHint') }}</span>
        <span class="sr-only" aria-live="polite">{{ selectedText }}</span>
        <div v-if="sceneFailed" class="cosmos-fallback">{{ $t('cosmosTitle') }}</div>
      </div>
      <TimelineScrubber
        v-if="scene && !sceneFailed"
        class="cosmos-scrubber"
        :length="meta.length"
        :cursor="cursor"
        :playing="playing"
        :direction="direction"
        :rate="rate"
        :histogram="meta.histogram"
        :ticks="ticks"
        :aria-text="ariaText"
        @seek="onSeek"
        @fling="scene.fling"
        @toggle="scene.toggle"
        @reverse="scene.play(scene.playing.value && scene.direction.value === -1 ? 1 : -1)"
        @jump-year="scene.jumpYear"
        @cycle-rate="scene.cycleRate"
        @nudge="onNudge"
        @seek-end="syncCursor"
      />
      <div class="cosmos-caption">
        <span>{{ $t('cosmosTitle') }}</span>
        <span v-if="loading">· {{ $t('cosmosLoading') }}</span>
        <span v-else>· {{ $t('cosmosOf', { total: meta.totalFormatted }) }}</span>
      </div>
    </div>
    <div class="hero-bottom">
      <span><span>{{ $t('domains') }}</span></span>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { buildActivityModel, computeHistogram, type ActivityModel } from '../contributions/core/model';
import type { GithubStore } from '../composables/useGithub';
import { useContributionsScene } from '../composables/useContributionsScene';
import ContributionControls from './contributions/ContributionControls.vue';
import ContributionHud from './contributions/ContributionHud.vue';
import TimelineScrubber from './contributions/TimelineScrubber.vue';

const props = defineProps<{ store: GithubStore }>();
const emit = defineEmits<{ (e: 'projects'): void }>();
const { locale, t } = useI18n();

const stageRef = ref<HTMLElement | null>(null);
const hostRef = ref<HTMLElement | null>(null);
const isFullscreen = ref(false);

const history = computed<readonly { date: string; count: number; level: number }[]>(() => props.store.data.value?.history ?? []);
const days = history;
const { scene, failed: sceneFailed, start } = useContributionsScene(hostRef, days);
const loading = computed(() => props.store.loading.value);

const meta = computed(() => {
  const model: ActivityModel = buildActivityModel(history.value);
  if (!scene.value) {
    return {
      length: model.length,
      total: model.total,
      years: model.years.map((span) => ({ key: span.key, start: span.start, end: span.end })),
      histogram: Array.from(computeHistogram(model)),
      totalFormatted: formatNumber(model.total),
    };
  }
  return {
    length: scene.value.meta.length,
    total: scene.value.meta.total,
    years: scene.value.meta.years,
    histogram: Array.from(scene.value.meta.histogram),
    totalFormatted: formatNumber(scene.value.meta.total),
  };
});

const cursor = computed(() => scene.value?.cursor.value ?? 0);
const playing = computed(() => scene.value?.playing.value ?? false);
const direction = computed<1 | -1>(() => scene.value?.direction.value ?? 1);
const rate = computed(() => scene.value?.rate.value ?? 12);
const introPlaying = computed(() => scene.value?.introPlaying.value ?? false);
const sample = computed(
  () =>
    scene.value?.sample.value ?? {
      index: 0,
      fraction: 0,
      date: history.value[0]?.date ?? '',
      nextDate: null,
      count: 0,
      dayCount: 0,
      level: 0,
      totalSoFar: 0,
      activeDaysSoFar: 0,
      streakSoFar: 0,
      bestSoFar: null,
      year: null,
      month: null,
      yearProgress: 0,
      totalProgress: 0,
    },
);
const selected = computed(() => scene.value?.selected.value ?? null);
const tooltip = computed(() => scene.value?.tooltip.value ?? null);
const world = computed(() => scene.value?.world.value ?? 'galaxy');
const cameraMode = computed(() => scene.value?.cameraMode.value ?? 'orbit');

const ticks = computed(() =>
  meta.value.years.map((span) => ({
    index: span.start,
    label: span.key,
    position: meta.value.length > 1 ? span.start / (meta.value.length - 1) : 0,
  })),
);

function formatNumber(value: number): string {
  return new Intl.NumberFormat(String(locale.value)).format(value);
}

const ariaText = computed(() => {
  if (!sample.value.date) return '';
  const date = new Intl.DateTimeFormat(String(locale.value), { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(sample.value.date + 'T12:00:00Z'),
  );
  return `${date} · ${t('cosmosDay', { count: formatNumber(sample.value.dayCount) })}`;
});

const selectedText = computed(() => {
  if (!selected.value) return '';
  const date = new Intl.DateTimeFormat(String(locale.value), { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(selected.value.date + 'T12:00:00Z'),
  );
  return `${date} · ${t('cosmosDay', { count: formatNumber(selected.value.count) })}`;
});

function onSeek(position: number): void {
  scene.value?.seek(position);
}

function onNudge(days: number): void {
  scene.value?.nudge(days);
}

function syncCursor(): void {
  // Reading the ref keeps the transport honest after a fling settles.
  void cursor.value;
}

function handleKey(event: KeyboardEvent): void {
  scene.value?.handleKey(event);
}

function goProjects(): void {
  emit('projects');
}

function syncFullscreen(): void {
  isFullscreen.value = document.fullscreenElement === stageRef.value;
}

async function toggleFullscreen(): Promise<void> {
  if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
  else await stageRef.value?.requestFullscreen().catch(() => {});
}

const uiVisible = ref(true);
let uiHideTimer: ReturnType<typeof setTimeout> | undefined;
const pokeUi = (): void => {
  uiVisible.value = true;
  if (uiHideTimer) clearTimeout(uiHideTimer);
  uiHideTimer = setTimeout(() => {
    uiVisible.value = false;
  }, 3800);
};
onMounted(() => {
  pokeUi();
  stageRef.value?.addEventListener('pointermove', pokeUi, { passive: true });
  stageRef.value?.addEventListener('pointerdown', pokeUi, { passive: true });
});
onBeforeUnmount(() => {
  if (uiHideTimer) clearTimeout(uiHideTimer);
});

onMounted(() => {
  document.addEventListener('fullscreenchange', syncFullscreen);
  void start();
});

onBeforeUnmount(() => document.removeEventListener('fullscreenchange', syncFullscreen));
</script>
