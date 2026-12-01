<template>
  <div class="language-chart">
    <h3>{{ $t('githubLanguages') }}</h3>
    <svg id="language-donut" viewBox="0 0 180 180" role="img" :aria-label="donutLabel">
      <circle cx="90" cy="90" r="64" fill="none" stroke="var(--line)" stroke-width="24" />
      <circle
        v-for="(slice, i) in donutSlices"
        :key="slice.lang"
        cx="90"
        cy="90"
        r="64"
        fill="none"
        :stroke="palette[i % palette.length]"
        stroke-width="24"
        :stroke-dasharray="`${slice.share * 402.124} 402.124`"
        :stroke-dashoffset="-slice.offset * 402.124"
        transform="rotate(-90 90 90)"
      >
        <title>{{ slice.lang }}: {{ formatNumber(slice.count) }}</title>
      </circle>
      <text x="90" y="96" text-anchor="middle" fill="var(--text)" font-size="29" font-family="var(--display)">
        {{ languageEntries.length }}
      </text>
    </svg>
    <div id="language-legend">
      <div v-for="(entry, i) in languageEntries" :key="entry[0]" class="language-row">
        <i :style="{ background: palette[i % palette.length] }"></i>
        <span>{{ entry[0] }}</span>
        <span>{{ formatNumber(entry[1]) }}</span>
      </div>
    </div>
    <p>{{ $t('languageBasis') }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { GithubStore } from '../../composables/useGithub';
import { formatNumber as formatNumberValue } from '../../core/format';

const props = defineProps<{ store: GithubStore }>();
const { locale } = useI18n();

const palette = ['#3974ef', '#c083ee', '#e8ae45', '#55b9b2', '#ed8678', '#91a64e', '#758fae', '#b6a1c5'];

const formatNumber = (value: number): string => formatNumberValue(value, locale.value);

const languageEntries = computed(() =>
  props.store.data.value ? Object.entries(props.store.data.value.languages) : [],
);

const donutSlices = computed(() => {
  const total = languageEntries.value.reduce((s, [, v]) => s + v, 0);
  let offset = 0;
  return languageEntries.value.map(([lang, count]) => {
    const share = total ? count / total : 0;
    const slice = { lang, count, share, offset };
    offset += share;
    return slice;
  });
});

const donutLabel = computed(
  () => `${locale.value}: ` + languageEntries.value.map(([l, c]) => `${l} ${formatNumber(c)}`).join(', '),
);
</script>
