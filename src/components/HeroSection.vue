<template>
  <section id="inicio" class="opening">
    <div class="identity">
      <div class="byline">
        <img src="/assets/avatar-original.webp" width="44" height="44" alt="" />
        <span>{{ $t('developer') }}</span>
      </div>
      <h1 dir="ltr">memelser<span class="dot">.</span></h1>
      <p>{{ $t('intro') }}</p>
      <div class="intro-links">
        <a class="button primary" href="?view=projects" @click.prevent="emit('projects')">
          {{ $t('explore') }}
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7" /></svg>
        </a>
        <router-link to="/cv"><span class="cv-label">{{ $t('cvViewCv') }}</span><span class="cv-short">CV</span></router-link>
        <a href="https://github.com/nglmercer" target="_blank" rel="noopener noreferrer">GitHub</a>
      </div>
    </div>
    <NoiseDemo v-if="active" />
  </section>
</template>

<script setup lang="ts">
import NoiseDemo from './NoiseDemo.vue';
defineProps<{ active: boolean }>();
const emit = defineEmits<{ (e: 'projects'): void }>();
</script>
