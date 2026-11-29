<template>
  <span ref="root" :aria-label="format(value)">{{ format(shown) }}</span>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = defineProps<{ value: number; format: (n: number) => string }>();

const root = ref<HTMLElement | null>(null);
const shown = ref(props.value);
let frame = 0;
let seen = false;
let observer: IntersectionObserver | null = null;

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function animate(from: number, to: number): void {
  cancelAnimationFrame(frame);
  if (reduced() || from === to) {
    shown.value = to;
    return;
  }
  const start = performance.now();
  const duration = 900;
  const step = (now: number): void => {
    const t = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    shown.value = Math.round(from + (to - from) * eased);
    if (t < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}

onMounted(() => {
  if (typeof IntersectionObserver === 'undefined' || reduced() || !root.value) return;
  shown.value = 0;
  observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    seen = true;
    observer?.disconnect();
    animate(0, props.value);
  });
  observer.observe(root.value);
});

watch(
  () => props.value,
  (to) => {
    // Data that arrives after the first reveal counts up from what is on screen.
    if (seen) animate(shown.value, to);
    else if (!observer) shown.value = to;
  },
);

onBeforeUnmount(() => {
  cancelAnimationFrame(frame);
  observer?.disconnect();
});
</script>
