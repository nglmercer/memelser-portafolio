<template>
  <section id="blog" class="blog section" aria-labelledby="blog-heading">
    <div v-if="!current" id="blog-index">
      <div class="blog-heading">
        <h1 id="blog-heading" tabindex="-1">{{ $t('blog') }}</h1>
        <div>
          <p>{{ $t('metaBlogDescription') }}</p>
          <p v-if="!isNative" class="blog-note">{{ $t('blogFallbackNote') }}</p>
        </div>
      </div>
      <div class="article-grid">
        <a
          v-for="(article, i) in postList"
          :key="article.slug"
          v-reveal="i"
          class="article-preview"
          :href="`/blog/${article.slug}`"
          @click.prevent="open(article.slug)"
        >
          <span class="article-symbol" aria-hidden="true">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" v-html="article.icon"></svg>
          </span>
          <span class="article-category">
            <span :class="{ 'experiment-badge': article.experiment }">{{ $t(article.category) }}</span>
            <span class="article-time">{{ $t('readingTime', { min: article.minutes }) }}</span>
          </span>
          <h2>{{ localized(article.title, String(locale)) }}</h2>
          <p>{{ localized(article.excerpt, String(locale)) }}</p>
          <span class="article-read">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1v15" />
            </svg>
            <span>{{ $t('readArticle') }}</span>
          </span>
        </a>
      </div>
    </div>

    <template v-else>
      <div
        class="reading-progress"
        role="progressbar"
        :aria-label="String($t('readingProgress'))"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="progress"
      >
        <i :style="{ transform: `scaleX(${progress / 100})` }"></i>
      </div>
      <div class="article-layout">
        <article class="article-reader" :aria-labelledby="`article-${current.slug}-title`">
          <a class="reader-back" href="/blog" @click.prevent="back">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m10 5-7 7 7 7M3 12h18" /></svg>
            <span>{{ $t('backBlog') }}</span>
          </a>
          <span class="article-category">
            <span :class="{ 'experiment-badge': current.experiment }">{{ $t(current.category) }}</span>
            <span class="article-time">{{ $t('readingTime', { min: current.minutes }) }}</span>
          </span>
          <h1 :id="`article-${current.slug}-title`" ref="titleRef" tabindex="-1">
            {{ localized(current.title, String(locale)) }}
          </h1>
          <p class="article-lead">{{ localized(current.excerpt, String(locale)) }}</p>
          <p v-if="!isNative" class="blog-note">{{ $t('blogFallbackNote') }}</p>
          <div
            v-if="html"
            ref="proseRef"
            class="article-prose"
            v-html="html"
            @click="onProseClick"
          ></div>
          <p v-else-if="failed" class="blog-note" role="alert">{{ $t('githubError') }}</p>
          <div v-else class="article-skeleton" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
          <div class="article-source">
            <span>{{ $t('relatedProject') }}</span>
            <a :href="`https://github.com/${current.repo.includes('/') ? current.repo : 'nglmercer/' + current.repo}`" target="_blank" rel="noopener noreferrer">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 19c-5 1-5-3-7-3M15 22v-4c0-1-.3-2-1-2 4-.5 6-2 6-6 0-1-.4-2-1-3 .2-1 .2-2-.2-3-2 0-3 1-3 1a12 12 0 0 0-7 0S7 4 5 4c-.4 1-.4 2-.2 3-.6 1-1 2-1 3 0 4 2 5.5 6 6-.7.5-1 1-1 2v4" />
              </svg>
              {{ current.repo }}
            </a>
          </div>
        </article>
        <nav v-if="headings.length" class="article-toc" :aria-label="String($t('tocTitle'))">
          <h2>{{ $t('tocTitle') }}</h2>
          <ol>
            <li v-for="heading in headings" :key="heading.id">
              <a
                :href="`#${heading.id}`"
                :aria-current="activeHeading === heading.id ? 'location' : undefined"
                @click.prevent="goToHeading(heading.id)"
                >{{ heading.text }}</a
              >
            </li>
          </ol>
        </nav>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { hasPost, routeFromPath, type PostSlug } from '../core/routing';
import { renderMarkdown, type Heading } from '../core/markdown';
import { articleLanguages, localized, postList, postMeta } from '../data/posts';
import { loadPostSource } from '../data/postSources';
import { vReveal } from '../directives/reveal';

const props = defineProps<{ post: PostSlug | null }>();
const emit = defineEmits<{
  (e: 'open', post: PostSlug): void;
  (e: 'back'): void;
}>();

const { locale, t } = useI18n();
const isNative = computed(() => (articleLanguages as readonly string[]).includes(String(locale.value)));
const current = computed(() => (props.post ? postMeta(props.post) : null));

const html = ref('');
const headings = ref<Heading[]>([]);
const failed = ref(false);
const progress = ref(0);
const activeHeading = ref('');
const proseRef = ref<HTMLElement | null>(null);
const titleRef = ref<HTMLElement | null>(null);

let observer: IntersectionObserver | null = null;
let token = 0;

async function load(): Promise<void> {
  const slug = props.post;
  const run = ++token;
  html.value = '';
  headings.value = [];
  failed.value = false;
  progress.value = 0;
  if (!slug) return;
  try {
    const source = await loadPostSource(slug, String(locale.value));
    if (run !== token) return;
    const rendered = renderMarkdown(source, { copy: String(t('copyCode')) });
    html.value = rendered.html;
    headings.value = rendered.headings;
    activeHeading.value = rendered.headings[0]?.id ?? '';
    await nextTick();
    observeHeadings();
    updateProgress();
  } catch {
    if (run === token) failed.value = true;
  }
}

function observeHeadings(): void {
  observer?.disconnect();
  const root = proseRef.value;
  if (!root || typeof IntersectionObserver === 'undefined') return;
  observer = new IntersectionObserver(
    (entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]) activeHeading.value = visible[0].target.id;
    },
    { rootMargin: '-80px 0px -65% 0px' },
  );
  root.querySelectorAll('h2[id]').forEach((node) => observer!.observe(node));
}

function updateProgress(): void {
  const root = proseRef.value;
  if (!root) return;
  const rect = root.getBoundingClientRect();
  const total = rect.height - window.innerHeight * 0.5;
  const done = Math.min(Math.max(-rect.top + window.innerHeight * 0.3, 0), Math.max(total, 1));
  progress.value = Math.round((done / Math.max(total, 1)) * 100);
}

let frame = 0;
function onScroll(): void {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    updateProgress();
  });
}

watch(
  () => [props.post, locale.value] as const,
  () => {
    void load();
  },
  { immediate: true },
);

watch(current, (post) => {
  if (post) window.addEventListener('scroll', onScroll, { passive: true });
  else window.removeEventListener('scroll', onScroll);
}, { immediate: true });

onBeforeUnmount(() => {
  observer?.disconnect();
  window.removeEventListener('scroll', onScroll);
  if (frame) cancelAnimationFrame(frame);
});

function goToHeading(id: string): void {
  const target = document.getElementById(id);
  if (!target) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  activeHeading.value = id;
}

async function onProseClick(event: MouseEvent): Promise<void> {
  const target = event.target as HTMLElement | null;
  const copy = target?.closest<HTMLButtonElement>('[data-copy]');
  if (copy) {
    const code = copy.closest('.code-block')?.querySelector('code')?.textContent ?? '';
    try {
      await navigator.clipboard.writeText(code);
      const original = copy.textContent;
      copy.textContent = String(t('copied'));
      copy.dataset.done = 'true';
      setTimeout(() => {
        copy.textContent = original;
        delete copy.dataset.done;
      }, 1600);
    } catch {
      /* clipboard unavailable: leave the code selectable */
    }
    return;
  }
  const link = target?.closest<HTMLAnchorElement>('a[data-internal]');
  if (link) {
    event.preventDefault();
    const route = routeFromPath(link.getAttribute('href') ?? '');
    if (route?.post) emit('open', route.post);
  }
}

function open(slug: PostSlug): void {
  emit('open', slug);
}

function back(): void {
  emit('back');
}
</script>
