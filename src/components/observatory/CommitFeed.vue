<template>
  <section class="commit-section" aria-labelledby="commits-heading">
    <div class="visual-heading">
      <h2 id="commits-heading">{{ $t('recentCommits') }}</h2>
      <p>{{ $t('recentCommitsHint') }}</p>
    </div>
    <div id="commit-feed">
      <a
        v-for="commit in store.data.value?.commits.slice(0, 8) ?? []"
        :key="commit.sha"
        class="commit-row"
        :href="commit.url"
        target="_blank"
        rel="noopener noreferrer"
      >
        <div class="commit-message" dir="auto">{{ commit.message }}</div>
        <div class="commit-meta">
          <span>{{ commit.repo }}</span>
          <code>{{ commit.sha.slice(0, 7) }}</code>
          <time>{{ formatDate(commit.date.slice(0, 10)) }}</time>
        </div>
      </a>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { GithubStore } from '../../composables/useGithub';
import { formatDate as formatDateValue } from '../../core/format';

defineProps<{ store: GithubStore }>();
const { locale } = useI18n();

const formatDate = (value: string): string => formatDateValue(value, locale.value);
</script>
