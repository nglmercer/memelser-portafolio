import type { Directive } from 'vue';

let observer: IntersectionObserver | null = null;

function shared(): IntersectionObserver {
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-visible');
        observer?.unobserve(entry.target);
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
    shared().observe(el);
  },
  unmounted(el) {
    observer?.unobserve(el);
  },
};
