import type { Directive } from 'vue';

let observer: IntersectionObserver | null = null;

function shared(): IntersectionObserver {
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target as HTMLElement;
        el.classList.add('is-visible');
        observer?.unobserve(el);
        // Drop the entrance class once the entrance ends so hover transforms are not delayed.
        el.addEventListener('transitionend', () => el.classList.remove('reveal'), { once: true });
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );
  return observer;
}

/**
 * Fades an element in the first time it scrolls into view. The binding value is its
 * position in a group and staggers the entrance. Nothing is hidden without JavaScript,
 * without IntersectionObserver or when the user prefers reduced motion.
 */
export const vReveal: Directive<HTMLElement, number | undefined> = {
  mounted(el, binding) {
    if (typeof IntersectionObserver === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.classList.add('reveal');
    el.style.setProperty('--i', String(Math.min(binding.value ?? 0, 8)));
    // Elements already on screen at mount would flash; the observer reveals them next frame.
    shared().observe(el);
  },
  unmounted(el) {
    observer?.unobserve(el);
  },
};
