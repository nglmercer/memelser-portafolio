<template>
  <details class="terrain-stats-card" aria-live="polite">
    <summary class="terrain-stats-toggle">
      <span class="terrain-stats-copy">
        <small>{{ $t('terrainStats') }}</small>
        <span class="terrain-stats-total">
          <strong>{{ formatNumber(stats.total) }}</strong>
          <em>{{ $t('terrainAxis') }}</em>
        </span>
      </span>
      <span class="terrain-stats-meter" aria-hidden="true"><i></i></span>
      <svg class="icon terrain-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    </summary>
    <div class="terrain-stats-body">
      <dl class="terrain-stats-grid">
        <div>
          <dt>{{ $t('terrainActiveDays') }}</dt>
          <dd>{{ formatNumber(stats.activeDays) }}</dd>
        </div>
        <div v-if="stats.best">
          <dt>{{ $t('terrainBestDay') }}</dt>
          <dd>{{ formatShortDate(stats.best.date) }} · {{ formatNumber(stats.best.count) }}</dd>
        </div>
        <div>
          <dt>{{ $t('terrainStreak') }}</dt>
          <dd>{{ $t('terrainDays', { count: formatNumber(stats.currentStreak) }) }}</dd>
        </div>
        <div>
          <dt>{{ $t('terrainLongestStreak') }}</dt>
          <dd>{{ $t('terrainDays', { count: formatNumber(stats.longestStreak) }) }}</dd>
        </div>
      </dl>
      <div class="terrain-card-legend" aria-hidden="true">
        <span class="terrain-card-legend-caption">{{ $t('terrainLegend') }}</span>
        <span class="terrain-card-legend-row">
          <span>0</span>
          <i></i>
          <span>{{ formatNumber(max) }}</span>
        </span>
      </div>
    </div>
  </details>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { TerrainStats } from '../../three/terrainModel';

const { stats, max } = defineProps<{ stats: TerrainStats; max: number }>();
const { locale } = useI18n();

function formatNumber(value: number): string {
  return new Intl.NumberFormat(String(locale.value)).format(value);
}

function formatShortDate(value: string): string {
  return new Intl.DateTimeFormat(String(locale.value), { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(value + 'T12:00:00Z'),
  );
}
</script>
