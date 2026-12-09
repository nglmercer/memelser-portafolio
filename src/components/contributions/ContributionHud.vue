<template>
  <div class="cosmos-hud">
    <div class="cosmos-hud-date" aria-hidden="true">
      <strong>{{ dateLabel }}</strong>
      <span>{{ weekdayLabel }}</span>
    </div>
    <dl class="cosmos-hud-stats">
      <div class="cosmos-hud-day">
        <dt>{{ $t('cosmosDay', { count: dayCount }) }}</dt>
        <dd class="cosmos-hud-total" aria-hidden="true">
          {{ formattedTotal }}<em>/ {{ formattedGrandTotal }}</em>
        </dd>
        <span class="sr-only">
          {{ $t('cosmosTotalSoFar') }}: {{ formattedTotal }} · {{ $t('cosmosOf', { total: formattedGrandTotal }) }}
        </span>
      </div>
    </dl>
    <div class="cosmos-hud-progress-label" aria-hidden="true">
      <strong>{{ progressPercent }}%</strong>
      <span>{{ sample.year?.key ?? '' }}</span>
    </div>
    <div class="cosmos-hud-progress" aria-hidden="true">
      <i :style="{ width: `${progress * 100}%` }"></i>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { TimelineSample } from '../../contributions/core/timeline';
import { tweenNumber } from '../../motion/counters';

const props = defineProps<{
  sample: TimelineSample;
  metaTotal: number;
}>();

const { locale } = useI18n();

const numberFormat = (value: number): string => new Intl.NumberFormat(String(locale.value)).format(Math.round(value));
const dayCount = computed(() => numberFormat(props.sample.dayCount));
const formattedTotal = computed(() => numberFormat(displayedTotal.value));
const formattedGrandTotal = computed(() => numberFormat(props.metaTotal));

const dateLabel = computed(() => {
  if (!props.sample.date) return '';
  return new Intl.DateTimeFormat(String(locale.value), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(props.sample.date + 'T12:00:00Z'));
});

const weekdayLabel = computed(() => {
  if (!props.sample.date) return '';
  return new Intl.DateTimeFormat(String(locale.value), {
    weekday: 'long',
    timeZone: 'UTC',
  }).format(new Date(props.sample.date + 'T12:00:00Z'));
});

const progress = computed(() => props.sample.totalProgress);
const progressPercent = computed(() => Math.round(progress.value * 100));

// The accumulated total ticks up with GSAP while the story plays.
const displayedTotal = ref(props.sample.totalSoFar);
let cancelTween: (() => void) | null = null;
watch(
  () => props.sample.totalSoFar,
  (target) => {
    cancelTween?.();
    void tweenNumber(displayedTotal, target, (value) => {
      displayedTotal.value = value;
    }).then((handle) => {
      cancelTween = handle.cancel;
    });
  },
);
watch(
  () => props.sample.date,
  () => {
    // A seek lands hard: counters jump, no tween.
    cancelTween?.();
    displayedTotal.value = props.sample.totalSoFar;
  },
);
</script>
