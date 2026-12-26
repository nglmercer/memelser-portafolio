<template>
  <div class="activity-filters compact-activity-filter">
    <details id="period-picker" class="preference-menu">
      <summary class="period-trigger" :aria-label="String($t('activityPeriod'))">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="3" />
          <path d="M7 3v4M17 3v4M3 11h18" />
        </svg>
        <span id="period-label">{{ periodLabel }}</span>
        <svg class="icon period-chevron" viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div class="period-panel">
        <fieldset id="period-options">
          <legend class="sr-only">{{ $t('activityPeriod') }}</legend>
          <label class="period-choice">
            <input
              type="radio"
              name="activity-period"
              value="recent"
              :checked="store.activePeriod.value === 'recent'"
              @change="store.selectPeriod('recent')"
            />
            <span>{{ $t('last365') }}</span>
          </label>
          <label v-for="year in store.years.value" :key="year" class="period-choice">
            <input
              type="radio"
              name="activity-period"
              :value="year"
              :checked="store.activePeriod.value === year"
              @change="store.selectPeriod(year)"
            />
            <span>{{ year }}</span>
          </label>
        </fieldset>
        <details id="custom-period">
          <summary>{{ $t('customRange') }}</summary>
          <form id="date-range-form" @submit.prevent="submitRange">
            <label for="range-start">{{ $t('startDate') }}</label>
            <input id="range-start" v-model="rangeStart" type="date" required :min="historyMin" :max="historyMax" />
            <label for="range-end">{{ $t('endDate') }}</label>
            <input id="range-end" v-model="rangeEnd" type="date" required :min="historyMin" :max="historyMax" />
            <button type="submit">{{ $t('applyDates') }}</button>
          </form>
          <p v-if="store.rangeError.value" id="range-error" role="alert">{{ $t('invalidDateRange') }}</p>
        </details>
      </div>
    </details>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { GithubStore } from '../../composables/useGithub';
import { formatDate as formatDateValue } from '../../core/format';

const props = defineProps<{ store: GithubStore }>();
const { locale, t } = useI18n();

const rangeStart = ref('');
const rangeEnd = ref('');

watch(
  () => props.store.rangeDays.value,
  () => {
    if (props.store.rangeDays.value.length) {
      rangeStart.value = props.store.rangeDays.value[0].date;
      rangeEnd.value = props.store.rangeDays.value.at(-1)!.date;
    }
  },
  { immediate: true },
);

const formatDate = (value: string): string => formatDateValue(value, locale.value);

const periodLabel = computed(() => {
  const period = props.store.activePeriod.value;
  if (period === 'recent') return String(t('last365'));
  if (period === 'custom' && props.store.rangeDays.value.length) {
    return `${formatDate(props.store.rangeDays.value[0].date)} – ${formatDate(props.store.rangeDays.value.at(-1)!.date)}`;
  }
  return period;
});

const historyMin = computed(() => props.store.data.value?.history[0].date ?? '');
const historyMax = computed(() => props.store.data.value?.history.at(-1)?.date ?? '');

function submitRange(): void {
  props.store.applyCustomRange(rangeStart.value, rangeEnd.value);
}
</script>
