<template>
  <div class="work-art" :class="project.illustration || (project.example ? 'flow' : 'screen')" dir="ltr">
    <template v-if="expanded && project.image">
      <img :src="'/work/' + project.image" :alt="project.name || project.repo" />
    </template>
    <div v-else-if="project.illustration === 'gift'" class="notification">
      <span class="rose">🌹</span>
      <span>Luna<small>TikTok LIVE</small></span><b>×5</b>
    </div>
    <div v-else-if="project.illustration === 'deck'" class="keypad">
      <span v-for="(path, i) in keys" :key="i">
        <svg class="icon" viewBox="0 0 24 24"><path :d="path" /></svg>
      </span>
    </div>
    <template v-else-if="project.illustration === 'noise'">
      <NoiseDemo v-if="expanded" />
      <div v-else class="bars">
        <i v-for="n in 84" :key="n" :style="{ height: amplitude(n) + '%' }"></i>
      </div>
    </template>
    <div v-else-if="project.illustration === 'player'" class="video-example">
      <svg viewBox="0 0 360 200" aria-hidden="true">
        <circle cx="235" cy="72" r="42" fill="#ffe0a4" />
        <path fill="#9a5267" d="M0 130 96 55 216 141 303 87 360 128V200H0Z" />
        <path fill="#342c55" d="M0 99 115 159 161 125 215 154 360 82V200H0Z" />
        <path stroke="white" stroke-width="3" d="M20 178H340" opacity=".5" />
        <path stroke="white" stroke-width="3" d="M20 178H125" />
        <circle cx="125" cy="178" r="5" fill="white" />
        <circle cx="180" cy="100" r="25" fill="#10182b" opacity=".8" />
        <path d="M174 89v22l17-11z" fill="white" />
      </svg>
    </div>
    <img v-else-if="project.image" :src="'/work/' + project.image" :alt="project.name || project.repo" loading="lazy" />
    <video
      v-else-if="project.video"
      :src="'/work/' + project.video + '#t=0.1'"
      :controls="expanded"
      :muted="true"
      preload="metadata"
      playsinline
      :aria-label="project.repo"
    ></video>
    <div v-else class="flow-body">
      <span v-for="(line, index) in project.example" :key="line">
        <svg v-if="index" class="icon" viewBox="0 0 24 24"><path d="M12 2v20m-6-6 6 6 6-6" /></svg>
        {{ line }}
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ShowcaseProject } from '../data/portfolio';
import NoiseDemo from './NoiseDemo.vue';
defineProps<{ project: ShowcaseProject; expanded?: boolean }>();
const keys = [
  'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 10v2a7 7 0 0 0 14 0v-2M12 19v3',
  'M3 5h13v14H3zM16 10l6-4v12l-6-4',
  'M8 5v14l11-7z',
  'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14',
  'M4 12h16M12 4v16',
  'M4 5h16v14H4zM8 2v6m8-6v6M8 22v-6m8 6v-6',
];
const amplitude = (n: number) => 4 + 83 * Math.abs(Math.sin(n / 7) * Math.cos(n / 3) * Math.sin(n * 7));
</script>
