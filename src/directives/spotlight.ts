import type { Directive } from 'vue';

const handlers = new WeakMap<HTMLElement, (event: PointerEvent) => void>();

/** Tracks the pointer over a card so CSS can draw a soft light under the cursor. */
export const vSpotlight: Directive<HTMLElement> = {
  mounted(el) {
    if (window.matchMedia('(pointer: coarse)').matches) return;
    let frame = 0;
    const onMove = (event: PointerEvent): void => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const rect = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${event.clientX - rect.left}px`);
        el.style.setProperty('--my', `${event.clientY - rect.top}px`);
      });
    };
    handlers.set(el, onMove);
    el.classList.add('has-spotlight');
    el.addEventListener('pointermove', onMove, { passive: true });
  },
  unmounted(el) {
    const handler = handlers.get(el);
    if (handler) el.removeEventListener('pointermove', handler);
    handlers.delete(el);
  },
};
