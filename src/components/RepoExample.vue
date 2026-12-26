<template>
  <details class="repo-example" @toggle="load">
    <summary>{{ $t('projectDetails') }}</summary>
    <div v-if="opened" class="repo-content">
      <WorkPreview v-if="project" :project="project" />
      <div>
        <a :href="repo.url + '#readme'" target="_blank" rel="noopener noreferrer">README ↗</a>
        <p v-if="pending" role="status">{{ $t('loadingGithub') }}</p>
        <p v-if="excerpt" dir="auto">{{ excerpt }}</p>
        <p v-if="repo.topics.length">{{ repo.topics.join(' · ') }}</p>
        <pre dir="ltr"><code>{{ example || 'git clone ' + repo.url + '.git' }}</code></pre>
      </div>
    </div>
  </details>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { Lexer } from 'marked';
import type { GithubRepo } from '../types';
import type { ShowcaseProject } from '../data/portfolio';
import WorkPreview from './WorkPreview.vue';

const props = defineProps<{ repo: GithubRepo; project?: ShowcaseProject }>();
const opened = ref(false);
const pending = ref(false);
const excerpt = ref('');
const example = ref('');
const controller = new AbortController();
onBeforeUnmount(() => controller.abort());

async function load(event: Event) {
  if (opened.value || !(event.target as HTMLDetailsElement).open) return;
  opened.value = true;
  if (props.project) return;
  pending.value = true;
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(`https://raw.githubusercontent.com/${props.repo.fullName}/HEAD/README.md`, {
      signal: controller.signal,
      referrerPolicy: 'no-referrer',
      credentials: 'omit',
    });
    if (!response.ok) return;
    // Untrusted Markdown is displayed as plain text only. Never mount HTML or execute examples.
    const tokens = Lexer.lex((await response.text()).slice(0, 32000));
    for (const token of tokens) {
      if (token.type === 'paragraph' && !excerpt.value) {
        const text = token.text
          .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
          .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
          .replace(/<[^>]*>|[*`]/g, '')
          .trim();
        if (text.length > 40 && !text.includes('https://')) excerpt.value = text.slice(0, 360);
      }
      if (token.type === 'code' && !example.value && token.text.length < 640) example.value = token.text;
      if (excerpt.value && example.value) break;
    }
  } catch {
    // Repositories without a reachable README still have a local clone example.
  } finally {
    clearTimeout(timer);
    pending.value = false;
  }
}
</script>
