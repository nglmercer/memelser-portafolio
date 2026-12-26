<template>
  <div class="activity-chart">
    <div class="chart-heading">
      <h3 id="activity-range-heading">{{ $t('selectedActivity') }}</h3>
      <span id="calendar-detail" aria-live="polite">{{ calendarDetail }}</span>
    </div>
    <div class="heatmap-scroll">
      <div id="heatmap" role="group" :aria-label="String($t('selectedActivity'))">
        <button
          v-for="(day, i) in store.rangeDays.value"
          :key="day.date"
          type="button"
          class="heat-day"
          :data-level="day.level"
          :style="{ '--c': Math.floor(i / 7) }"
          :title="`${formatDate(day.date)} / ${formatNumber(day.count)} ${$t('contributionsCount')}`"
          :aria-label="`${formatDate(day.date)} / ${formatNumber(day.count)} ${$t('contributionsCount')}`"
          :tabindex="i === dayIndex ? 0 : -1"
          @pointerenter="dayIndex = i"
          @focus="dayIndex = i"
          @keydown="onHeatKey($event, i)"
        ></button>
      </div>
    </div>
    <div class="heat-legend">
      <span>{{ $t('lowActivity') }}</span>
      <i data-level="0"></i><i data-level="1"></i><i data-level="2"></i><i data-level="3"></i><i data-level="4"></i>
      <span>{{ $t('highActivity') }}</span>
    </div>
    <div id="monthly-bars" role="img" :aria-label="monthlyLabel">
      <div v-for="(bar, bi) in monthlyBars" :key="bar.month" class="month-col" :style="{ '--i': bi }">
        <span
          class="month-bar"
          :style="{ height: bar.height + 'px' }"
          :title="`${bar.month} / ${formatNumber(bar.count)}`"
        ></span>
        <span class="month-label">{{ bar.label }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { GithubStore } from '../../composables/useGithub';
import { formatDate as formatDateValue, formatNumber as formatNumberValue } from '../../core/format';

const props = defineProps<{ store: GithubStore }>();
const { locale } = useI18n();

const dayIndex = ref(0);

watch(
  () => props.store.rangeDays.value.length,
  () => {
    dayIndex.value = Math.max(0, props.store.rangeDays.value.length - 1);
  },
  { immediate: true },
);

const formatNumber = (value: number): string => formatNumberValue(value, locale.value);
const formatDate = (value: string): string => formatDateValue(value, locale.value);

const calendarDetail = computed(() => {
  const day = props.store.rangeDays.value[dayIndex.value];
  if (!day) return '';
  return `${formatDate(day.date)} / ${formatNumber(day.count)}`;
});

const monthlyBars = computed(() => {
  const monthly = new Map<string, number>();
  for (const d of props.store.rangeDays.value) {
    monthly.set(d.date.slice(0, 7), (monthly.get(d.date.slice(0, 7)) ?? 0) + d.count);
  }
  const max = Math.max(1, ...monthly.values());
  return [...monthly].map(([month, count]) => ({
    month,
    count,
    height: (count / max) * 90 + 4,
    label: new Intl.DateTimeFormat(locale.value, { month: 'short', timeZone: 'UTC' }).format(
      new Date(month + '-15T12:00:00Z'),
    ),
  }));
});

const monthlyLabel = computed(
  () => `${locale.value}: ` + [...monthlyBars.value].map((b) => `${b.month} ${formatNumber(b.count)}`).join(', '),
);

function onHeatKey(event: KeyboardEvent, i: number): void {
  const rtl = document.documentElement.dir === 'rtl';
  const step: Record<string, number> = {
    ArrowUp: -1,
    ArrowDown: 1,
    ArrowLeft: rtl ? 7 : -7,
    ArrowRight: rtl ? -7 : 7,
    Home: -props.store.rangeDays.value.length,
    End: props.store.rangeDays.value.length,
  };
  const delta = step[event.key];
  if (delta !== undefined) {
    event.preventDefault();
    dayIndex.value = Math.max(0, Math.min(props.store.rangeDays.value.length - 1, i + delta));
    const grid = (event.currentTarget as HTMLElement).parentElement;
    (grid?.children[dayIndex.value] as HTMLButtonElement | undefined)?.focus();
  }
}
</script>
