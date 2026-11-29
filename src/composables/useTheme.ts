import { ref } from 'vue';
import { normalizeTheme, persistTheme, readSavedTheme, resolveTheme, themes, type Theme } from '../core/theme';

export { themes, type Theme };

const activeTheme = ref<Theme>(typeof document !== 'undefined' ? resolveTheme(readSavedTheme()) : 'light');

function applyToDom(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  const background = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
}

export function useTheme() {
  function setTheme(value: unknown, announce = true): void {
    const next = normalizeTheme(value);
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    const animate =
      announce &&
      typeof doc.startViewTransition === 'function' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const commit = (): void => {
      activeTheme.value = next;
      applyToDom(next);
      window.dispatchEvent(new CustomEvent('portfolio:themechange', { detail: { theme: next } }));
    };
    if (animate) {
      const root = document.documentElement;
      const origin = document.querySelector('#theme-menu')?.getBoundingClientRect();
      root.style.setProperty('--tx', `${origin ? origin.left + origin.width / 2 : window.innerWidth - 80}px`);
      root.style.setProperty('--ty', `${origin ? origin.top + origin.height / 2 : 40}px`);
      root.classList.add('theme-transition');
      const transition = doc.startViewTransition!(commit) as { finished?: Promise<unknown> };
      void transition.finished?.finally(() => root.classList.remove('theme-transition'));
    } else {
      commit();
    }
    persistTheme(next);
  }

  function initTheme(): void {
    activeTheme.value = resolveTheme(readSavedTheme());
    applyToDom(activeTheme.value);
  }

  return { activeTheme, setTheme, initTheme };
}
