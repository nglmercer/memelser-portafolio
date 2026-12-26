<template>
  <div class="visual-loading" v-if="store.loading.value || store.error.value">
    <p id="github-data-status" role="status">{{ $t(store.error.value ? 'githubError' : 'loadingGithub') }}</p>
    <button v-if="store.error.value" id="github-retry" type="button" @click="store.load()">
      {{ $t('retry') }}
    </button>
  </div>
  <div v-if="store.data.value" id="github-visuals">
    <section v-reveal class="github-observatory" aria-labelledby="github-activity-heading">
      <div class="visual-heading">
        <h2 id="github-activity-heading">{{ $t('githubActivity') }}</h2>
        <a href="https://github.com/nglmercer" target="_blank" rel="noopener noreferrer">{{ $t('viewGithub') }}</a>
        <PeriodPicker :store="store" />
      </div>
      <div id="github-stat-grid">
        <div class="github-stat">
          <strong>{{ formatNumber(store.data.value.stats.publicRepos) }}</strong>
          <span>{{ $t('publicRepos') }}</span>
        </div>
        <div class="github-stat">
          <strong>{{ formatNumber(store.data.value.stats.stars) }}</strong>
          <span>{{ $t('earnedStars') }}</span>
        </div>
        <div class="github-stat">
          <strong>{{ formatNumber(store.totals.value.contributions) }}</strong>
          <span>{{ $t('contributionsCount') }}</span>
        </div>
        <div class="github-stat">
          <strong>{{ formatNumber(store.totals.value.activeDays) }}</strong>
          <span>{{ $t('activeDays') }}</span>
        </div>
      </div>
      <div class="github-chart-layout">
        <ActivityHeatmap :store="store" />
        <LanguageDonut :store="store" />
      </div>
      <p id="snapshot-date" class="snapshot-date">
        {{ $t('githubSnapshot', { date: formatDate(store.data.value.days.at(-1)!.date) }) }}
      </p>
    </section>
    <CommitFeed :store="store" />
  </div>
</template>

<script setup lang="ts">
import { vReveal } from '../directives/reveal';
import { useI18n } from 'vue-i18n';
import type { GithubStore } from '../composables/useGithub';
import { formatDate as formatDateValue, formatNumber as formatNumberValue } from '../core/format';
import ActivityHeatmap from './observatory/ActivityHeatmap.vue';
import CommitFeed from './observatory/CommitFeed.vue';
import LanguageDonut from './observatory/LanguageDonut.vue';
import PeriodPicker from './observatory/PeriodPicker.vue';

const props = defineProps<{ store: GithubStore }>();
const { locale } = useI18n();

const formatNumber = (value: number): string => formatNumberValue(value, locale.value);
const formatDate = (value: string): string => formatDateValue(value, locale.value);
</script>
