<template>
  <a class="skip" href="/projects" @click.prevent="navigate('projects')"><span>{{ $t('skip') }}</span></a>
  <SiteHeader :view="view" @navigate="navigate" @language="setLanguage" />
  <main>
    <div id="panel-home" role="tabpanel" aria-labelledby="tab-home" tabindex="0" :hidden="view !== 'home'">
      <HeroSection :store="github" @projects="navigate('projects')" />
      <GithubObservatory :store="github" />
    </div>
    <div
      id="panel-projects"
      role="tabpanel"
      aria-labelledby="tab-projects"
      tabindex="0"
      :hidden="view !== 'projects'"
    >
      <ProjectExplorer :store="github" />
      <ProjectsSection :store="github" />
    </div>
    <div id="panel-blog" role="tabpanel" aria-labelledby="tab-blog" tabindex="0" :hidden="view !== 'blog'">
      <BlogSection :post="post" @open="(slug) => navigate('blog', slug)" @back="() => navigate('blog')" />
    </div>
    <div id="panel-about" role="tabpanel" aria-labelledby="tab-about" tabindex="0" :hidden="view !== 'about'">
      <AboutSection />
    </div>
  </main>
  <SiteFooter @home="navigate('home')" />
  <CommandPalette @navigate="(next, slug) => navigate(next, slug ?? null)" />
  <div class="sr-only" id="theme-status" role="status" aria-live="polite"></div>
  <div class="sr-only" id="language-status" role="status" aria-live="polite"></div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import CommandPalette from '../components/CommandPalette.vue';
import AboutSection from '../components/AboutSection.vue';
import BlogSection from '../components/BlogSection.vue';
import GithubObservatory from '../components/GithubObservatory.vue';
import HeroSection from '../components/HeroSection.vue';
import ProjectExplorer from '../components/ProjectExplorer.vue';
import ProjectsSection from '../components/ProjectsSection.vue';
import SiteFooter from '../components/SiteFooter.vue';
import SiteHeader from '../components/SiteHeader.vue';
import { useGithub } from '../composables/useGithub';
import { useLanguage } from '../composables/useLanguage';
import { useTheme } from '../composables/useTheme';
import { pathFor, routeFromUrl, type PostSlug, type View } from '../core/routing';
import { localized, postMeta } from '../data/posts';

const route = useRoute();
const router = useRouter();
const { t, locale } = useI18n();
const { initTheme } = useTheme();
const { setLanguage, initFromRoute } = useLanguage();
const github = useGithub();

const parsed = computed(() => routeFromUrl(new URL(route.fullPath, 'https://portfolio.invalid').href));
const view = computed<View>(() => parsed.value.view);
const post = computed<PostSlug | null>(() => parsed.value.post);

function navigate(next: View, nextPost: PostSlug | null = null): void {
  const lang = route.query.lang;
  const go = async (): Promise<void> => {
    await router.push({ path: pathFor(next, nextPost), query: typeof lang === 'string' ? { lang } : {} }).catch(() => {});
    await nextTick();
    window.scrollTo({ top: 0 });
  };
  const doc = document as Document & { startViewTransition?: (cb: () => Promise<void>) => unknown };
  if (doc.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    doc.startViewTransition(go);
  } else {
    void go();
  }
}

function updateMetadata(): void {
  const article = post.value ? postMeta(post.value) : null;
  document.title = article
    ? `${localized(article.title, String(locale.value))} | memelser`
    : view.value === 'home'
      ? String(t('metaTitle'))
      : `${t(view.value)} | memelser`;
  const description = article
    ? localized(article.excerpt, String(locale.value))
    : String(t(view.value === 'blog' ? 'metaBlogDescription' : 'metaDescription'));
  document.querySelector('meta[name="description"]')?.setAttribute('content', description);
}

watch([view, post, locale], updateMetadata);

onMounted(() => {
  initTheme();
  initFromRoute();
  // Legacy ?view=, ?post= and #hash links redirect to the canonical path.
  const canonical = pathFor(view.value, post.value);
  if (route.path !== canonical && !route.path.startsWith('/cv')) {
    const lang = route.query.lang;
    router.replace({ path: canonical, query: typeof lang === 'string' ? { lang } : {} }).catch(() => {});
  }
  updateMetadata();
  void github.load();
});
</script>
