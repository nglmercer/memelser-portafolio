/**
 * Theme bridge: reads the design tokens (CSS custom properties) into
 * linear-space RGB triples the 3D materials can consume, and keeps them
 * fresh when the site theme changes (`portfolio:themechange`).
 */

export interface Palette {
  /** Background — drives the canvas clear colour. */
  bg: [number, number, number];
  surface: [number, number, number];
  line: [number, number, number];
  text: [number, number, number];
  muted: [number, number, number];
  accent: [number, number, number];
  /** accent mixed toward white — hot star colour. */
  accentHot: [number, number, number];
  /** accent mixed toward surface — cool dust colour. */
  accentCool: [number, number, number];
}

/** sRGB → linear per channel (the 3D pipeline shades in linear light). */
export function srgbChannelToLinear(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
}

export function srgbToLinearTuple(rgb: readonly [number, number, number]): [number, number, number] {
  return [srgbChannelToLinear(rgb[0]), srgbChannelToLinear(rgb[1]), srgbChannelToLinear(rgb[2])];
}

export function mixRgb(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

/** Parses `#rgb`, `#rrggbb` and `rgb()` strings; falls back to fallback. */
export function parseColor(value: string, fallback: readonly [number, number, number]): [number, number, number] {
  const text = value.trim().toLowerCase();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(text);
  if (hex) {
    const body = hex[1];
    if (body.length === 3) {
      return [
        parseInt(body[0] + body[0], 16) / 255,
        parseInt(body[1] + body[1], 16) / 255,
        parseInt(body[2] + body[2], 16) / 255,
      ];
    }
    return [
      parseInt(body.slice(0, 2), 16) / 255,
      parseInt(body.slice(2, 4), 16) / 255,
      parseInt(body.slice(4, 6), 16) / 255,
    ];
  }
  const fn = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(text);
  if (fn) return [Number(fn[1]) / 255, Number(fn[2]) / 255, Number(fn[3]) / 255];
  return [fallback[0], fallback[1], fallback[2]];
}

const FALLBACK: Palette = {
  bg: [0.063, 0.066, 0.059],
  surface: [0.09, 0.098, 0.086],
  line: [0.188, 0.2, 0.168],
  text: [0.953, 0.957, 0.925],
  muted: [0.635, 0.651, 0.608],
  accent: [0.816, 1, 0.443],
  accentHot: [0.95, 1, 0.8],
  accentCool: [0.3, 0.42, 0.25],
};

/**
 * Palette for the 3D stage. The cosmos always renders on a deep dark base —
 * additive glow has no meaning on a light surface — and takes only the theme
 * accent from the page; overlay UI uses fixed high-contrast cosmos tokens so
 * both page themes share the same legible night stage.
 */
export function readStagePalette(root: Element = document.documentElement): Palette {
  const styles = getComputedStyle(root);
  const accent = srgbToLinearTuple(parseColor(styles.getPropertyValue('--accent').trim(), [0.816, 1, 0.443]));
  const isLight = root.getAttribute('data-theme') === 'light';
  const pageBg = srgbToLinearTuple(parseColor(styles.getPropertyValue('--bg').trim(), [0.063, 0.066, 0.059]));
  const base = isLight ? srgbToLinearTuple([0.016, 0.02, 0.04]) : mixRgb(pageBg, [0.002, 0.002, 0.004], 0.62);
  const bg = mixRgb(base, accent, 0.035);
  return {
    bg,
    surface: mixRgb(bg, accent, 0.1),
    line: mixRgb(accent, bg, 0.68),
    text: srgbToLinearTuple([0.93, 0.95, 0.99]),
    muted: srgbToLinearTuple([0.62, 0.66, 0.74]),
    accent,
    accentHot: mixRgb(accent, [1, 1, 1], 0.55),
    accentCool: mixRgb(mixRgb(accent, [0.12, 0.2, 0.5], 0.55), bg, 0.35),
  };
}

/**
 * Live palette: re-reads tokens on theme change events and notifies the
 * scene so materials can refresh their uniforms.
 */
export class ThemePalette {
  current: Palette;
  private readonly listener: () => void;
  private onChange: ((palette: Palette) => void) | null = null;

  constructor() {
    this.current = typeof document === 'undefined' ? FALLBACK : readStagePalette();
    this.listener = () => {
      if (typeof document === 'undefined') return;
      this.current = readStagePalette();
      this.onChange?.(this.current);
    };
  }

  /** Starts listening; returns a detach function. */
  attach(onChange: (palette: Palette) => void): () => void {
    this.onChange = onChange;
    if (typeof window !== 'undefined') window.addEventListener('portfolio:themechange', this.listener);
    return () => this.detach();
  }

  detach(): void {
    if (typeof window !== 'undefined') window.removeEventListener('portfolio:themechange', this.listener);
    this.onChange = null;
  }
}
