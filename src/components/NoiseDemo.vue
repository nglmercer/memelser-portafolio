<template>
  <div class="listening" role="group" :aria-label="$t('projectNoise')">
    <canvas
      ref="canvas"
      class="ribbon"
      width="1200"
      height="640"
      aria-hidden="true"
      @pointermove="follow"
      @pointerleave="resetPointer"
    ></canvas>
    <div class="listen-bar">
      <button
        type="button"
        class="listen-play"
        :aria-label="playing ? $t('stopSample') : $t('playSample')"
        :disabled="loading"
        @click="toggle"
      >
        <svg viewBox="0 0 44 44" aria-hidden="true">
          <circle
            cx="22"
            cy="22"
            r="20"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            pathLength="1"
            :stroke-dasharray="progress + ' 1'"
            transform="rotate(-90 22 22)"
          />
          <path fill="currentColor" :d="playing ? 'M15 15h14v14H15z' : 'M17 13v18l14-9z'" />
        </svg>
      </button>
      <div class="listen-title">
        <a href="https://remakelive.github.io/nnnoiseless/" target="_blank" rel="noopener noreferrer">
          nnnoiseless <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5M6 5h13v13" /></svg>
        </a>
        <span>{{ $t('noiseReduction') }}</span>
      </div>
      <div class="ab-switch">
        <button
          v-for="mode in [false, true]"
          :key="String(mode)"
          type="button"
          :aria-pressed="clean === mode"
          @click="clean = mode"
        >{{ $t(mode ? 'filteredAudio' : 'rawAudio') }}</button>
      </div>
    </div>
    <p v-if="failed" role="alert">{{ $t('audioFailed') }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

const { locale } = useI18n();
const language = computed(() => (locale.value === 'es' ? 'es' : 'en'));
const canvas = ref<HTMLCanvasElement | null>(null);
const playing = ref(false);
const clean = ref(false);
const loading = ref(false);
const failed = ref(false);
const progress = ref(0);
let context: AudioContext | undefined;
let pair: AudioBuffer | undefined;
let tracks: AudioBufferSourceNode[] = [];
let gains: GainNode[] = [];
let started = 0;
let request: AbortController | undefined;

function stop() {
  for (const track of tracks) {
    track.onended = null;
    track.stop();
  }
  tracks = [];
  gains = [];
  playing.value = false;
  progress.value = 0;
}

function mix() {
  gains.forEach((gain, i) => {
    gain.gain.setTargetAtTime(i === Number(clean.value) ? 1 : 0, gain.context.currentTime, 0.012);
  });
}

async function toggle() {
  if (playing.value) return stop();
  failed.value = false;
  loading.value = true;
  request = new AbortController();
  const { signal } = request;
  try {
    context ??= new AudioContext();
    await context.resume();
    if (!pair) {
      const response = await fetch(`/work/${language.value}.flac`, { signal });
      if (!response.ok) throw new Error('Audio unavailable');
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      if (signal.aborted) return;
      pair = buffer;
    }
    if (signal.aborted) return;
    // Each nnnoiseless tour file contains two time-aligned takes, concatenated.
    // Play both on the same clock and crossfade in place when switching filters.
    const duration = pair.duration / 2;
    started = context.currentTime + 0.02;
    for (const i of [0, 1]) {
      const track = context.createBufferSource();
      const gain = context.createGain();
      track.buffer = pair;
      gain.gain.value = i === Number(clean.value) ? 1 : 0;
      track.connect(gain).connect(context.destination);
      track.start(started, i * duration, duration);
      tracks.push(track);
      gains.push(gain);
    }
    tracks[0].onended = stop;
    playing.value = true;
    schedule();
  } catch {
    if (!signal.aborted) {
      stop();
      failed.value = true;
    }
  } finally {
    if (!signal.aborted) loading.value = false;
  }
}

function reset() {
  request?.abort();
  stop();
  loading.value = failed.value = false;
  pair = undefined;
}
watch(language, reset);

// A stylised ribbon. The noise switch removes the fine ripples, while
// playback modulates the larger curves using the level of the selected take.
let frame = 0;
let pointer = 0;
let tilt = 0;
let phase = 0;
let noise = 1;
let last = 0;
let previousShape = '';
let reduced: MediaQueryList;
let observer: MutationObserver;
function resetPointer() {
  pointer = 0;
  schedule();
}
function follow(event: PointerEvent) {
  if (reduced.matches || event.pointerType !== 'mouse') return;
  pointer = event.offsetX / (canvas.value?.clientWidth || 1) - 0.5;
  schedule();
}
function schedule() {
  if (!frame) frame = requestAnimationFrame(draw);
}
function draw(now: number) {
  frame = 0;
  const el = canvas.value;
  const ctx = el?.getContext('2d');
  if (!el || !ctx) return;
  const target = clean.value ? 0 : 1;
  if (reduced.matches) pointer = 0;
  tilt = reduced.matches ? 0 : tilt + (pointer - tilt) * 0.12;
  noise = reduced.matches ? target : noise + (target - noise) * 0.13;
  let volume = 0;
  if (playing.value && context && pair) {
    const elapsed = Math.max(0, context.currentTime - started);
    progress.value = Math.min(1, (elapsed * 2) / pair.duration);
    if (!reduced.matches) {
      const samples = pair.getChannelData(0);
      const start = Math.floor(elapsed * pair.sampleRate + (clean.value ? pair.length / 2 : 0));
      for (let i = start; i < Math.min(samples.length, start + 960); i += 8) volume += Math.abs(samples[i]);
      phase += Math.min(50, now - last) * 0.002;
    }
  }
  last = now;
  const motion = reduced.matches ? 0 : Math.min(0.3, volume / 40);
  const color = getComputedStyle(el).color;
  const shape = [noise, tilt, phase, motion, color].join(',');
  if (playing.value || Math.abs(pointer - tilt) > 0.001 || Math.abs(target - noise) > 0.001) schedule();
  if (shape === previousShape) return;
  previousShape = shape;
  ctx.clearRect(0, 0, el.width, el.height);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.75;
  ctx.globalAlpha = 0.8;
  for (let i = 0; i <= 84; i++) {
    const t = i / 84;
    ctx.beginPath();
    for (let x = 0; x <= 1200; x += 3) {
      const u = x / 1200;
      const envelope = Math.sin(Math.PI * u);
      const angle = u * 11 - t * 4.7 + phase + tilt * 2;
      const wave = Math.sin(angle) * 182 + Math.cos(17 * u + t * 2 + phase) * 66;
      const ripple = Math.sin(42 * u - 9 * t + phase) * 20 + Math.cos(73 * u + 5 * t) * 7;
      const y = 330 + (t - 0.5) * 58 + envelope * ((1 + motion) * wave + ripple * noise);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}
watch(clean, () => {
  mix();
  schedule();
});
onMounted(() => {
  reduced = matchMedia('(prefers-reduced-motion: reduce)');
  observer = new MutationObserver(schedule);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  schedule();
});
onBeforeUnmount(() => {
  reset();
  void context?.close();
  cancelAnimationFrame(frame);
  observer.disconnect();
});
</script>
