<template>
  <section class="contributions section">
    <div class="contribution-heading">
      <h2>{{ $t('contributions') }}</h2>
      <p>{{ $t('contributionIntro') }}</p>
    </div>
    <div class="contribution-grid">
      <article
        v-for="(item, i) in contributionList"
        :key="item.repo"
        v-reveal="i"
        v-spotlight
        class="contribution"
        :class="{ 'is-highlight': item.highlight }"
      >
        <div class="contribution-top">
          <a
            class="contribution-repo"
            :href="`https://github.com/${item.repo}`"
            target="_blank"
            rel="noopener noreferrer"
          >
            <h3>{{ item.repo }}</h3>
            <span>{{ $t('stars', { count: formatNumber(item.stars) }) }}</span>
          </a>
          <span v-if="item.highlight" class="contribution-badge">{{ $t('ongoingContributions') }}</span>
        </div>
        <p>{{ $t(item.text) }}</p>
        <p v-if="item.items.length > 1" class="contribution-count">{{
          $t('contributionCount', { count: item.items.length })
        }}</p>
        <ul class="contribution-list">
          <li v-for="entry in item.items" :key="entry.number">
            <a :href="`https://github.com/${item.repo}/pull/${entry.number}`" target="_blank" rel="noopener noreferrer">
              <span class="pr-number">#{{ entry.number }}</span>
              <span v-if="entry.scope" class="pr-scope">{{ entry.scope }}</span>
              <span v-if="entry.title" class="pr-title">{{ entry.title }}</span>
              <time :datetime="entry.date">{{ entry.date }}</time>
            </a>
          </li>
        </ul>
      </article>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { showcaseContributions } from '../data/portfolio';
import { formatNumber as formatNumberValue } from '../core/format';
import { vReveal } from '../directives/reveal';
import { vSpotlight } from '../directives/spotlight';

const { locale } = useI18n();
const contributionList = showcaseContributions;
const formatNumber = (value: number) => formatNumberValue(value, locale.value);
</script>
