/**
 * Animated number ticker for HUD counters, backed by GSAP (loaded lazily —
 * the helper is only called from components that are already on screen).
 * Falls back to an instant set when GSAP cannot load or motion is reduced.
 */

interface TweenTarget {
  value: number;
}

const reducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type GsapLike = {
  to: (target: unknown, vars: Record<string, unknown>) => unknown;
};

let gsapPromise: Promise<GsapLike | null> | null = null;

async function loadGsap(): Promise<GsapLike | null> {
  gsapPromise ??= import('gsap')
    .then((module) => module.default as unknown as GsapLike)
    .catch(() => null);
  return gsapPromise;
}

export interface NumberTweenHandle {
  cancel: () => void;
}

/**
 * Animates `onUpdate(value)` from the current displayed value to `target`.
 * Values snap instantly for reduced motion; duration scales down for small
 * deltas so the counter never feels laggy.
 */
export async function tweenNumber(
  current: { value: number },
  target: number,
  onUpdate: (value: number) => void,
  options: { maxDuration?: number; locale?: string } = {},
): Promise<NumberTweenHandle> {
  const maxDuration = options.maxDuration ?? 0.7;
  const delta = Math.abs(target - current.value);
  if (reducedMotion() || delta < 1) {
    current.value = target;
    onUpdate(target);
    return { cancel: () => {} };
  }
  const gsap = await loadGsap();
  if (!gsap) {
    current.value = target;
    onUpdate(target);
    return { cancel: () => {} };
  }
  const proxy: TweenTarget = { value: current.value };
  const duration = Math.min(maxDuration, Math.max(0.25, delta / Math.max(2000, target || 1) * maxDuration * 6));
  const tween = gsap.to(proxy, {
    value: target,
    duration,
    ease: 'power2.out',
    overwrite: true,
    onUpdate: () => {
      current.value = proxy.value;
      onUpdate(Math.round(proxy.value));
    },
  });
  return {
    cancel: () => {
      (tween as { kill?: () => void }).kill?.();
    },
  };
}
