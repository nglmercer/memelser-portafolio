<template>
  <div class="cosmos-transport">
    <div class="cosmos-transport-buttons">
      <button
        type="button"
        class="cosmos-tool"
        :data-tooltip="String($t('cosmosPrevYear'))"
        :aria-label="String($t('cosmosPrevYear'))"
        @click="emit('jumpYear', -1)"
      >
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5v14M18 6l-7 6 7 6" /></svg>
      </button>
      <button
        type="button"
        class="cosmos-tool"
        :class="{ 'is-active': direction === -1 && playing }"
        :aria-pressed="direction === -1 && playing"
        :data-tooltip="String($t('cosmosRewind'))"
        :aria-label="String($t('cosmosRewind'))"
        @click="emit('reverse')"
      >
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 4 12l7 7M20 5l-7 7 7 7" /></svg>
      </button>
      <button
        type="button"
        class="cosmos-tool cosmos-play"
        :aria-pressed="playing"
        :data-tooltip="String(playing ? $t('cosmosPause') : $t('cosmosPlay'))"
        :aria-label="String(playing ? $t('cosmosPause') : $t('cosmosPlay'))"
        @click="emit('toggle')"
      >
        <svg v-if="playing" class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" /></svg>
        <svg v-else class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
      </button>
      <button
        type="button"
        class="cosmos-tool"
        :data-tooltip="String($t('cosmosNextYear'))"
        :aria-label="String($t('cosmosNextYear'))"
        @click="emit('jumpYear', 1)"
      >
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 7 6-7 6M18 5v14" /></svg>
      </button>
      <button
        type="button"
        class="cosmos-tool cosmos-speed"
        :data-tooltip="String($t('cosmosSpeed', { value: speedLabel }))"
        :aria-label="String($t('cosmosSpeed', { value: speedLabel }))"
        @click="emit('cycleRate')"
      >
        <span aria-hidden="true">×{{ speedLabel }}</span>
      </button>
    </div>
    <div
      ref="trackRef"
      class="cosmos-track"
      role="slider"
      tabindex="0"
      :aria-valuemin="0"
      :aria-valuemax="Math.max(0, length - 1)"
      :aria-valuenow="Math.round(cursor)"
      :aria-valuetext="ariaText"
      :aria-label="String($t('cosmosTitle'))"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @keydown="onKeyDown"
    >
      <div class="cosmos-track-rail" aria-hidden="true">
        <i
          v-for="(bar, index) in histogramBars"
          :key="index"
          class="cosmos-track-bar"
          :style="{ height: `${Math.max(6, bar * 100)}%` }"
        ></i>
        <span
          v-for="tick in ticks"
          :key="tick.index"
          class="cosmos-tick"
          :style="{ left: `${tick.position * 100}%` }"
        >
          <em>{{ tick.label }}</em>
        </span>
      </div>
      <div class="cosmos-track-fill" :style="{ width: `${progress * 100}%` }" aria-hidden="true"></div>
      <div class="cosmos-knob" :class="{ 'is-playing': playing }" :style="{ left: `${progress * 100}%` }" aria-hidden="true">
        <i></i>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps<{
  /** Number of days in the timeline. */
  length: number;
  /** Current fractional day index (driven by the scene, every frame). */
  cursor: number;
  playing: boolean;
  /** 1 forward, -1 reverse. */
  direction: 1 | -1;
  /** Days per second while playing. */
  rate: number;
  /** Normalised activity histogram for the track. */
  histogram: readonly number[];
  /** Year boundary ticks. */
  ticks: { index: number; label: string; position: number }[];
  /** Formatted aria text describing the current day. */
  ariaText: string;
}>();

const emit = defineEmits<{
  (e: 'seek', position: number): void;
  (e: 'fling', velocity: number): void;
  (e: 'toggle'): void;
  (e: 'reverse'): void;
  (e: 'jumpYear', direction: 1 | -1): void;
  (e: 'cycleRate'): void;
  (e: 'nudge', days: number): void;
  (e: 'seekEnd'): void;
}>();

const { t } = useI18n();
const trackRef = ref<HTMLElement | null>(null);
const seeking = ref(false);

const progress = computed(() => (props.length > 1 ? Math.max(0, Math.min(1, props.cursor / (props.length - 1))) : 0));
const speedLabel = computed(() => String(Math.max(1, Math.round(props.rate / 12))));

const histogramBars = computed(() => {
  // Downsample to ~64 bars for the rail.
  const target = 64;
  const source = props.histogram;
  if (source.length <= target) return Array.from(source);
  const step = source.length / target;
  const bars: number[] = [];
  for (let i = 0; i < target; i++) {
    let sum = 0;
    for (let s = Math.floor(i * step); s < Math.floor((i + 1) * step); s++) sum += source[s] ?? 0;
    bars.push(sum / Math.max(1, Math.floor(step)));
  }
  return bars;
});

// Position → day index. Pointer events give us CSS pixels relative to the track.
const positionFromEvent = (event: PointerEvent): number => {
  const track = trackRef.value;
  if (!track) return 0;
  const rect = track.getBoundingClientRect();
  const fraction = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
  return fraction * Math.max(0, props.length - 1);
};

// Fling bookkeeping: the last two samples determine the release velocity.
let lastSample: { time: number; position: number } | null = null;

const onPointerDown = (event: PointerEvent): void => {
  try {
    trackRef.value?.setPointerCapture(event.pointerId);
  } catch {
    // Synthetic pointer events (and a few embedded browsers) do not always expose a capturable id.
  }
  seeking.value = true;
  lastSample = { time: performance.now(), position: positionFromEvent(event) };
  emit('seek', lastSample.position);
};

const onPointerMove = (event: PointerEvent): void => {
  if (!seeking.value) return;
  const position = positionFromEvent(event);
  const now = performance.now();
  if (lastSample && now - lastSample.time > 16) {
    lastSample = { time: now, position };
  } else if (!lastSample) {
    lastSample = { time: now, position };
  }
  emit('seek', position);
};

const onPointerUp = (event: PointerEvent): void => {
  if (!seeking.value) return;
  seeking.value = false;
  try {
    trackRef.value?.releasePointerCapture?.(event.pointerId);
  } catch {
    // Matching guard for the capture call above.
  }
  const position = positionFromEvent(event);
  if (lastSample) {
    const elapsed = Math.max(1, performance.now() - lastSample.time) / 1000;
    const velocity = (position - lastSample.position) / elapsed;
    if (Math.abs(velocity) > 6) emit('fling', velocity);
  }
  lastSample = null;
  emit('seekEnd');
};

const onKeyDown = (event: KeyboardEvent): void => {
  if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'ArrowLeft') emit('nudge', event.shiftKey ? -30 : -7);
    else if (event.key === 'ArrowRight') emit('nudge', event.shiftKey ? 30 : 7);
    else if (event.key === 'Home') emit('seek', 0);
    else emit('seek', props.length - 1);
    emit('seekEnd');
    return;
  }
  if (event.key === ' ' || event.key === 'Spacebar') {
    event.preventDefault();
    event.stopPropagation();
    emit('toggle');
  }
};

defineExpose({ seeking });
</script>
