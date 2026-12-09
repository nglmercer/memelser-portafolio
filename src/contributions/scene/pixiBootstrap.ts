/**
 * Pixi bootstrap: dynamic import of pixi.js + @pixi/3d (both stay out of the
 * main bundle), Application/View3D construction, lighting, post-processing
 * and teardown. Everything below runs inside the lazy chunk.
 */

export interface BootstrappedPixi {
  /** The dynamically imported pixi module namespace. */
  pixi: typeof import('pixi.js');
  /** The dynamically imported 3D extension. */
  pixi3d: typeof import('@pixi/3d');
  app: import('pixi.js').Application;
  view: import('@pixi/3d').View3D;
  /** Which backend the renderer actually picked. */
  backend: 'webgpu' | 'webgl';
  bloom: import('@pixi/3d/extras').BloomEffect | null;
  destroy: () => void;
}

export interface BootstrapOptions {
  host: HTMLElement;
  /** Initial clear colour (hex string, from the stage palette). */
  background: string;
  /** Optional device-pixel-ratio cap. */
  maxPixelRatio?: number;
}

function hexFromLinear(rgb: readonly [number, number, number]): number {
  const toSrgb = (c: number): number => Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055));
  return (toSrgb(rgb[0]) << 16) | (toSrgb(rgb[1]) << 8) | toSrgb(rgb[2]);
}

/** Renders the radial glow sprite texture shared by head/glow billboards. */
export function makeGlowTexture(pixi: typeof import('pixi.js'), size = 128, stops?: [number, string][]): import('pixi.js').Texture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (context) {
    const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [offset, color] of stops ?? [
      [0, 'rgba(255,255,255,1)'],
      [0.18, 'rgba(255,255,255,0.55)'],
      [0.42, 'rgba(255,255,255,0.16)'],
      [0.75, 'rgba(255,255,255,0.04)'],
      [1, 'rgba(255,255,255,0)'],
    ]) {
      gradient.addColorStop(offset, color);
    }
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  }
  return pixi.Texture.from(canvas);
}

/**
 * Creates the Application + View3D and appends the canvas into `host`.
 * The 3D extension must be imported before `app.init`, so the renderer gets
 * the 3D backends registered (otherwise a View3D draws nothing).
 */
export async function bootstrapPixi(options: BootstrapOptions): Promise<BootstrappedPixi> {
  const [pixi, pixi3d] = await Promise.all([import('pixi.js'), import('@pixi/3d')]);

  const pixelRatio = Math.min(window.devicePixelRatio || 1, options.maxPixelRatio ?? 2);
  const app = new pixi.Application();
  await app.init({
    preference: 'webgpu', // falls back to WebGL2 automatically when unavailable
    antialias: true,
    backgroundAlpha: 1,
    background: options.background,
    resolution: pixelRatio,
    autoDensity: true,
    resizeTo: options.host,
    powerPreference: 'high-performance',
  });
  options.host.appendChild(app.canvas);
  app.canvas.style.display = 'block';
  app.canvas.style.width = '100%';
  app.canvas.style.height = '100%';

  const backend: 'webgpu' | 'webgl' = app.renderer instanceof pixi.WebGPURenderer ? 'webgpu' : 'webgl';

  const view = new pixi3d.View3D({
    autoResize: true,
    toneMapping: 'aces',
    exposure: 1.1,
    environment: { skyColor: 0x1a2030, groundColor: 0x05070c, intensity: 0.55 },
    shadowQuality: 'medium',
    cull: 'gpu',
  });
  app.stage.addChild(view);

  let bloom: import('@pixi/3d/extras').BloomEffect | null = null;
  {
    const extras = await import('@pixi/3d/extras');
    bloom = new extras.BloomEffect({ intensity: 1.15, radius: 0.65 });
    view.passes = [bloom];
  }

  const destroy = (): void => {
    try {
      bloom?.destroy();
    } catch {
      /* effect may already be gone with the graph */
    }
    view.destroy({ children: true });
    app.destroy(true, { children: true, texture: false });
  };

  return { pixi, pixi3d, app, view, backend, bloom, destroy };
}

/** Linear palette triple → pixi hex number for clear colours / lights. */
export function linearToHex(rgb: readonly [number, number, number]): number {
  return hexFromLinear(rgb);
}
