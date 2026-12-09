import { onBeforeUnmount, ref, shallowRef, watch, type Ref } from 'vue';
import type { ActivityDay } from '../core/activityRange';
import type { ContributionsScene } from '../contributions/scene/contributionsScene';

/**
 * Vue bridge for the contribution cosmos. The engine module (and with it
 * pixi.js + @pixi/3d) only loads when the hero actually starts, so the main
 * bundle stays untouched. The scene settles on the final frame and skips
 * time-based motion under `prefers-reduced-motion`, mirroring the site's
 * other animated surfaces.
 */
export function useContributionsScene(
  hostRef: Ref<HTMLElement | null>,
  days: Ref<readonly ActivityDay[]>,
): {
  scene: Ref<ContributionsScene | null>;
  failed: Ref<boolean>;
  start: () => Promise<void>;
} {
  const scene = shallowRef<ContributionsScene | null>(null);
  const failed = ref(false);
  let starting = false;

  const reducedMotion = (): boolean =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  async function start(): Promise<void> {
    if (starting || scene.value || failed.value) return;
    const host = hostRef.value;
    if (!host || !days.value.length) return;
    starting = true;
    try {
      const module = await import('../contributions/scene/contributionsScene');
      scene.value = await module.createContributionsScene(host, days.value, {
        reducedMotion: reducedMotion(),
      });
      failed.value = scene.value.failed.value;
    } catch (error) {
      console.error('Contribution cosmos failed to start', error);
      failed.value = true;
    } finally {
      starting = false;
    }
  }

  // The engine reacts live if the user flips the OS setting mid-session.
  const media =
    typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const onReducedChange = (): void => {
    scene.value?.setReducedMotion(reducedMotion());
  };
  media?.addEventListener('change', onReducedChange);

  // New data (a refresh of the snapshot) rebuilds nothing here: the scene owns
  // its own model built once from the days it was started with. HeroSection
  // only starts the scene once the first non-empty history arrives.
  watch(days, (next) => {
    if (next.length && !scene.value) void start();
  });

  onBeforeUnmount(() => {
    media?.removeEventListener('change', onReducedChange);
    scene.value?.dispose();
    scene.value = null;
  });

  return { scene, failed, start };
}
