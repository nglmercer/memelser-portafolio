export const themes = ['lime', 'violet', 'cyan', 'ember', 'light'] as const;
export type Theme = (typeof themes)[number];

export const THEME_STORAGE_KEY = 'memelser.theme';

export function normalizeTheme(value: unknown): Theme {
  return (themes as readonly string[]).includes(value as string) ? (value as Theme) : 'light';
}

/** First visit: follow the operating system (dark systems get the violet theme). */
export function resolveTheme(saved: unknown): Theme {
  if ((themes as readonly string[]).includes(saved as string)) return saved as Theme;
  const dark = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  return dark ? 'violet' : 'light';
}

export function readSavedTheme(): string | null {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function persistTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* Optional device preference. */
  }
}
