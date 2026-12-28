<template>
  <section class="gallery" :class="{ compact }" :aria-label="$t('featuredHeading')">
    <div class="gallery-head">
      <h2>{{ $t('featuredHeading') }}</h2>
      <a v-if="compact" href="?view=projects" @click.prevent="emit('all')">{{ $t('seeAll') }}
        <svg class="icon" viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7" /></svg>
      </a>
      <a v-else href="#repository-explorer">{{ $t('projectExplorer') }}
        <svg class="icon" viewBox="0 0 24 24"><path d="M12 4v16m-7-7 7 7 7-7" /></svg>
      </a>
    </div>
    <div class="work-grid">
      <article v-for="project in featured" :key="project.repo" class="work-item">
        <button
          type="button"
          class="art-button"
          :aria-label="$t('projectDetails') + ' · ' + project.repo"
          aria-haspopup="dialog"
          @click="show(project)"
        >
          <WorkPreview :project="project" aria-hidden="true" />
          <span class="enlarge">
            <svg class="icon" viewBox="0 0 24 24"><path d="M14 4h6v6M4 14v6h6M20 4l-6 6M4 20l6-6" /></svg>
          </span>
        </button>
        <h3><button type="button" @click="show(project)">{{ project.name ?? project.repo }}</button></h3>
        <p>{{ $t(project.description) }}</p>
        <div class="work-links">
          <a v-if="site(project)" :href="site(project)" target="_blank" rel="noopener noreferrer">
            {{ project.demo ? $t('liveDemo') : siteLabel(site(project)!) }} ↗
          </a>
          <a :href="repoUrl(project.repo)" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
        </div>
      </article>
    </div>
    <template v-if="!compact && secondary.length">
      <h3 class="more-heading">{{ $t('moreProjects') }}</h3>
      <div class="work-grid more-grid">
        <article v-for="project in secondary" :key="project.repo" class="work-item">
          <button
            type="button"
            class="art-button"
            :aria-label="$t('projectDetails') + ' · ' + project.repo"
            aria-haspopup="dialog"
            @click="show(project)"
          >
            <WorkPreview :project="project" aria-hidden="true" />
            <span class="enlarge">
              <svg class="icon" viewBox="0 0 24 24"><path d="M14 4h6v6M4 14v6h6M20 4l-6 6M4 20l6-6" /></svg>
            </span>
          </button>
          <h3><button type="button" @click="show(project)">{{ project.name ?? project.repo }}</button></h3>
          <p>{{ $t(project.description) }}</p>
          <div class="work-links">
            <a v-if="site(project)" :href="site(project)" target="_blank" rel="noopener noreferrer">
              {{ project.demo ? $t('liveDemo') : siteLabel(site(project)!) }} ↗
            </a>
            <a :href="repoUrl(project.repo)" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
          </div>
        </article>
      </div>
    </template>
    <dialog
      ref="modal"
      class="viewer"
      :aria-label="selected?.repo"
      @close="selected = null"
      @click.self="modal?.close()"
      @keydown="step"
    >
      <div v-if="selected" class="viewer-body">
        <div class="viewer-head">
          <h2>{{ selected.name ?? selected.repo }}</h2>
          <button type="button" :aria-label="$t('previousProject')" @click="move(-1)">‹</button>
          <button type="button" :aria-label="$t('nextProject')" @click="move(1)">›</button>
          <button type="button" :aria-label="$t('paletteClose')" @click="modal?.close()">×</button>
        </div>
        <WorkPreview :key="selected.repo" :project="selected" expanded />
        <p>{{ $t(selected.description) }}</p>
        <div class="work-links">
          <span>{{ selected.tags.join(' · ') }} · ☆ {{ stars(selected) }}</span>
          <a v-if="site(selected)" :href="site(selected)" target="_blank" rel="noopener noreferrer">
            {{ selected.demo ? $t('liveDemo') : siteLabel(site(selected)!) }} ↗
          </a>
          <a :href="repoUrl(selected.repo)" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
        </div>
      </div>
    </dialog>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import type { GithubStore } from '../composables/useGithub';
import { fullName, repoUrl, showcaseProjects, siteLabel, type ShowcaseProject } from '../data/portfolio';
import WorkPreview from './WorkPreview.vue';
const props = defineProps<{ store: GithubStore; compact?: boolean }>();
const emit = defineEmits<{ (e: 'all'): void }>();
const featuredAll = computed(() => showcaseProjects.filter((project) => project.featured));
const secondary = computed(() => showcaseProjects.filter((project) => !project.featured));
const featured = computed(() => (props.compact ? featuredAll.value.slice(0, 3) : featuredAll.value));
const modal = ref<HTMLDialogElement | null>(null);
const selected = ref<ShowcaseProject | null>(null);
function stars(project: ShowcaseProject) {
  return props.store.data.value?.repos.find((repo) => repo.fullName === fullName(project))?.stars ?? project.stars;
}
function site(project: ShowcaseProject) {
  return (
    project.demo ?? props.store.data.value?.repos.find((repo) => repo.fullName === fullName(project))?.demo ?? undefined
  );
}
async function show(project: ShowcaseProject) {
  selected.value = project;
  await nextTick();
  modal.value?.showModal();
}
function step(event: KeyboardEvent) {
  if (event.target instanceof HTMLVideoElement) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? -1 : 1);
  }
}
function move(delta: number) {
  modal.value?.scrollTo(0, 0);
  const index = showcaseProjects.findIndex((project) => project.repo === selected.value?.repo);
  selected.value = showcaseProjects[(index + delta + showcaseProjects.length) % showcaseProjects.length];
}
</script>
