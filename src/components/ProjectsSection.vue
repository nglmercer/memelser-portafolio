<template>
  <section id="proyectos" class="projects section">
    <div class="section-heading">
      <h2>{{ $t('featuredHeading') }}</h2>
      <a
        href="https://github.com/nglmercer?tab=repositories"
        target="_blank"
        rel="noopener noreferrer"
        class="text-link"
      >
        <span>{{ $t('allRepos') }}</span>
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
          <path :d="githubPath" />
        </svg>
        <span>GitHub</span>
      </a>
    </div>
    <div class="project-grid">
      <article
        v-for="(project, i) in featured"
        :key="project.repo"
        v-reveal="i"
        v-spotlight
        class="project"
      >
        <div class="project-top">
          <span>{{ $t(project.category) }}</span>
          <span v-if="starsOf(project) > 0">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" />
            </svg>
            <span>{{ $t('stars', { count: formatNumber(starsOf(project)) }) }}</span>
          </span>
        </div>
        <div class="project-wordmark" aria-hidden="true">
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" v-html="project.icon"></svg>
        </div>
        <img
          v-if="project.image"
          class="project-shot"
          :src="project.image"
          :alt="project.repo"
          width="640"
          height="360"
          loading="lazy"
          decoding="async"
        />
        <div class="project-body">
          <h3>
            <a class="project-link" :href="repoUrl(project)" target="_blank" rel="noopener noreferrer">{{
              project.repo
            }}</a>
          </h3>
          <p>{{ $t(project.description) }}</p>
          <div class="project-footer">
            <span v-for="tag in project.tags" :key="tag" class="tag">{{ tag }}</span>
            <span class="project-links">
              <a v-if="demoOf(project)" :href="demoOf(project)!" target="_blank" rel="noopener noreferrer">
                {{ demoLabel(demoOf(project)!) }}
              </a>
              <span class="repo-label">
                <span>{{ $t('repository') }}</span>
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="githubPath" /></svg>
              </span>
            </span>
          </div>
        </div>
      </article>
    </div>

    <h3 class="more-heading">{{ $t('moreProjects') }}</h3>
    <div class="more-grid">
      <article
        v-for="(project, i) in more"
        :key="project.repo"
        v-reveal="i % 3"
        v-spotlight
        class="more-project"
      >
        <div class="more-top">
          <span class="more-icon" aria-hidden="true">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" v-html="project.icon"></svg>
          </span>
          <h4>
            <a class="project-link" :href="repoUrl(project)" target="_blank" rel="noopener noreferrer">{{
              project.repo
            }}</a>
          </h4>
          <a
            v-if="demoOf(project)"
            class="more-demo"
            :href="demoOf(project)!"
            target="_blank"
            rel="noopener noreferrer"
            >{{ demoLabel(demoOf(project)!) }}</a
          >
        </div>
        <p>{{ $t(project.description) }}</p>
        <div class="project-footer">
          <span v-for="tag in project.tags" :key="tag" class="tag">{{ tag }}</span>
        </div>
      </article>
    </div>
    <p v-if="store.data.value" class="source-note">
      {{ $t('githubSnapshot', { date: store.data.value.snapshot }) }}
    </p>
  </section>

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
        <p v-if="item.items.length > 1" class="contribution-count">{{ $t('contributionCount', { count: item.items.length }) }}</p>
        <ul class="contribution-list">
          <li v-for="entry in item.items" :key="entry.number">
            <a
              :href="`https://github.com/${item.repo}/pull/${entry.number}`"
              target="_blank"
              rel="noopener noreferrer"
            >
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
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { GithubStore } from '../composables/useGithub';
import { showcaseContributions, showcaseProjects, type ShowcaseProject } from '../data/portfolio';
import { vReveal } from '../directives/reveal';
import { vSpotlight } from '../directives/spotlight';

const props = defineProps<{ store: GithubStore }>();
const { locale } = useI18n();

const githubPath =
  'M9 19c-5 1-5-3-7-3M15 22v-4c0-1-.3-2-1-2 4-.5 6-2 6-6 0-1-.4-2-1-3 .2-1 .2-2-.2-3-2 0-3 1-3 1a12 12 0 0 0-7 0S7 4 5 4c-.4 1-.4 2-.2 3-.6 1-1 2-1 3 0 4 2 5.5 6 6-.7.5-1 1-1 2v4';

const featured = showcaseProjects.filter((project) => project.featured);
const more = showcaseProjects.filter((project) => !project.featured);
const contributionList = showcaseContributions;

const repos = computed(() => new Map((props.store.data.value?.repos ?? []).map((repo) => [repo.name, repo])));

function formatNumber(value: number): string {
  return new Intl.NumberFormat(String(locale.value)).format(value);
}

/** Live count from the GitHub snapshot, falling back to the last known value. */
function starsOf(project: ShowcaseProject): number {
  return repos.value.get(project.repo)?.stars ?? project.stars;
}

function demoOf(project: ShowcaseProject): string | null {
  const repo = repos.value.get(project.repo);
  return repo?.demo || repo?.homepage || null;
}

function repoUrl(project: ShowcaseProject): string {
  return `https://github.com/nglmercer/${project.repo}`;
}

function demoLabel(url: string): string {
  try {
    const host = new URL(url).hostname;
    if (host.endsWith('npmjs.com')) return 'npm';
    if (host.endsWith('mozilla.org')) return 'Firefox';
    if (host.endsWith('crates.io')) return 'crates.io';
  } catch {
    /* fall through */
  }
  return 'Demo';
}
</script>
