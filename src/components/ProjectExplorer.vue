<template>
  <section id="repository-explorer" class="catalog" aria-labelledby="explorer-heading">
    <h2 id="explorer-heading">{{ $t('projectExplorer') }}</h2>
    <div v-if="store.data.value">
      <div class="search-row">
        <input
          v-model="store.search.value"
          type="search"
          :placeholder="$t('findProject')"
          :aria-label="$t('findProject')"
        />
        <output :aria-label="$t('publicRepos')"
        >{{ store.filtered.value.length }} / {{ store.data.value.repos.length }}</output>
      </div>
      <p v-if="!store.filtered.value.length">{{ $t('noProjects') }}</p>
      <article v-for="repo in store.filtered.value.slice(0, visible)" :key="repo.id" class="repo-line">
        <div>
          <h3><a :href="repo.url" target="_blank" rel="noopener noreferrer">{{ repo.fullName }} ↗</a></h3>
          <p v-if="highlight(repo)">{{ $t(highlight(repo)!.description) }}</p>
          <p v-else-if="repo.description" dir="auto">{{ repo.description }}</p>
          <p v-else>{{ repo.topics.join(' · ') || formatDate(repo.updated.slice(0, 10), locale) }}</p>
        </div>
        <span>{{ repo.language }} <span v-if="repo.isFork">· {{ $t('forkLabel') }}</span></span>
        <span>☆ {{ repo.stars }}</span>
        <a v-if="repo.demo" :href="repo.demo" target="_blank" rel="noopener noreferrer">{{ siteLabel(repo.demo) }} ↗</a>
        <RepoExample :repo="repo" :project="highlight(repo)" />
      </article>
      <button v-if="visible < store.filtered.value.length" class="button primary" type="button" @click="visible += 12">
        {{ $t('moreResults') }}
      </button>
      <p class="source-note">{{ $t('githubSnapshot', { date: formatDate(store.data.value.snapshot, locale) }) }}</p>
    </div>
    <button v-else-if="store.error.value" type="button" @click="store.load()">{{ $t('retry') }}</button>
    <p v-else>{{ $t('loadingGithub') }}</p>
  </section>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { GithubRepo } from '../types';
import type { GithubStore } from '../composables/useGithub';
import { fullName, showcaseProjects, siteLabel } from '../data/portfolio';
import { formatDate } from '../core/format';
import RepoExample from './RepoExample.vue';
const props = defineProps<{ store: GithubStore }>();
const { locale } = useI18n();
const visible = ref(12);
const highlight = (repo: GithubRepo) => showcaseProjects.find((p) => fullName(p) === repo.fullName);
watch(props.store.search, () => {
  visible.value = 12;
});
</script>
