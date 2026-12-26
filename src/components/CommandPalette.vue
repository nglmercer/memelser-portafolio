<template>
  <Teleport to="body">
    <div v-if="open" class="palette-backdrop" @pointerdown.self="close">
      <div class="palette" role="dialog" aria-modal="true" :aria-label="String($t('paletteOpen'))" @keydown="onKeydown">
        <input
          ref="inputRef"
          v-model="query"
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          :aria-activedescendant="results.length ? `palette-${active}` : undefined"
          :placeholder="String($t('palettePlaceholder'))"
          autocomplete="off"
          spellcheck="false"
        />
        <ul id="palette-list" role="listbox">
          <template v-for="(item, i) in results" :key="item.id">
            <li v-if="i === 0 || results[i - 1].group !== item.group" class="palette-group" role="presentation">
              {{ item.group }}
            </li>
            <li role="presentation">
              <button
                :id="`palette-${i}`"
                type="button"
                role="option"
                :aria-selected="i === active"
                @pointermove="active = i"
                @click="run(item)"
              >
                <span>{{ item.label }}</span>
                <span v-if="item.hint" class="palette-hint">{{ item.hint }}</span>
              </button>
            </li>
          </template>
        </ul>
        <p v-if="!results.length" class="palette-empty">{{ $t('paletteEmpty') }}</p>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { LANGUAGE_NAMES, supportedLanguages, useLanguage } from '../composables/useLanguage';
import { themes, useTheme } from '../composables/useTheme';
import { postSlugs, views, type PostSlug, type View } from '../core/routing';
import { localized, postMeta } from '../data/posts';

import type { GithubRepo } from '../types';
const props = defineProps<{ repos?: GithubRepo[] }>();
const emit = defineEmits<{ (e: 'navigate', view: View, post?: PostSlug): void }>();

interface Item {
  id: string;
  group: string;
  label: string;
  hint?: string;
  run: () => void;
}

const { t, locale } = useI18n();
const { setTheme } = useTheme();
const { setLanguage } = useLanguage();

const open = ref(false);
const query = ref('');
const active = ref(0);
const inputRef = ref<HTMLInputElement | null>(null);
let opener: HTMLElement | null = null;

const themeLabels: Record<string, string> = {
  lime: 'themeLime',
  violet: 'themeViolet',
  cyan: 'themeCyan',
  ember: 'themeEmber',
  light: 'themeLight',
};

const items = computed<Item[]>(() => {
  const loc = String(locale.value);
  const list: Item[] = [];
  for (const view of views) {
    list.push({
      id: `view-${view}`,
      group: String(t('paletteSections')),
      label: String(t(view)),
      run: () => emit('navigate', view),
    });
  }
  for (const slug of postSlugs) {
    const meta = postMeta(slug);
    list.push({
      id: `post-${slug}`,
      group: String(t('blog')),
      label: localized(meta.title, loc),
      run: () => emit('navigate', 'blog', slug),
    });
  }
  list.push({
    id: 'cv',
    group: String(t('paletteSections')),
    label: String(t('cvViewCv')),
    run: () => window.location.assign('/cv'),
  });
  list.push({
    id: 'github',
    group: String(t('paletteSections')),
    label: String(t('github')),
    run: () => window.open('https://github.com/nglmercer', '_blank', 'noopener'),
  });
  for (const theme of themes) {
    list.push({
      id: `theme-${theme}`,
      group: String(t('theme')),
      label: String(t(themeLabels[theme] ?? theme)),
      run: () => setTheme(theme),
    });
  }
  for (const code of supportedLanguages) {
    list.push({
      id: `lang-${code}`,
      group: String(t('language')),
      label: LANGUAGE_NAMES[code] ?? code,
      hint: code.toUpperCase(),
      run: () => setLanguage(code),
    });
  }
  if (query.value.trim()) {
    for (const repo of props.repos ?? []) {
      list.push({
        id: 'repo-' + repo.id,
        group: String(t('projects')),
        label: repo.fullName,
        hint: 'GitHub',
        run: () => window.open(repo.url, '_blank', 'noopener'),
      });
    }
  }
  return list;
});

const results = computed(() => {
  const q = query.value.trim().toLocaleLowerCase();
  const found = q ? items.value.filter((item) => item.label.toLocaleLowerCase().includes(q)) : items.value;
  return found.slice(0, 40);
});

watch(query, () => (active.value = 0));

async function show(): Promise<void> {
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  query.value = '';
  active.value = 0;
  open.value = true;
  await nextTick();
  inputRef.value?.focus();
}

function close(): void {
  open.value = false;
  opener?.focus();
}

function run(item: Item): void {
  close();
  item.run();
}

function onKeydown(event: KeyboardEvent): void {
  const count = results.value.length;
  if (event.key === 'Escape') {
    event.preventDefault();
    close();
  } else if (event.key === 'ArrowDown' && count) {
    event.preventDefault();
    active.value = (active.value + 1) % count;
  } else if (event.key === 'ArrowUp' && count) {
    event.preventDefault();
    active.value = (active.value - 1 + count) % count;
  } else if (event.key === 'Enter' && count) {
    event.preventDefault();
    run(results.value[active.value]);
  } else if (event.key === 'Tab') {
    event.preventDefault();
  }
  if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
    void nextTick(() => document.getElementById(`palette-${active.value}`)?.scrollIntoView({ block: 'nearest' }));
  }
}

function onGlobalKey(event: KeyboardEvent): void {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    if (open.value) close();
    else void show();
  }
}

function onOpenRequest(): void {
  if (!open.value) void show();
}

onMounted(() => {
  window.addEventListener('keydown', onGlobalKey);
  window.addEventListener('portfolio:open-palette', onOpenRequest);
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKey);
  window.removeEventListener('portfolio:open-palette', onOpenRequest);
});
</script>
