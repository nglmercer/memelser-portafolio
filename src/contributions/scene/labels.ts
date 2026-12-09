import type { View3D } from '@pixi/3d';
import { Container, Point, Text } from 'pixi.js';
import type { Palette } from './palette';

/**
 * 2D label layer: pixi Text objects pinned to 3D world positions through
 * `view.worldToScreen`. Labels live on the stage above the View3D, so they
 * always draw over the 3D and stay crisp at any resolution.
 */

export interface LabelDef {
  id: string;
  text: string;
  x: number;
  y: number;
  z: number;
  kind: 'year' | 'month';
  /** Timeline day at which the label becomes part of the travelled history. */
  reveal?: number;
}

export class LabelLayer {
  private readonly stage: Container;
  private readonly view: View3D;
  private readonly container: Container;
  private readonly entries: { def: LabelDef; text: Text }[] = [];
  private readonly scratch = new Point();
  private palette: Palette;
  private fontFamily = "'DM Sans', ui-sans-serif, sans-serif";

  constructor(stage: Container, view: View3D, palette: Palette) {
    this.stage = stage;
    this.view = view;
    this.palette = palette;
    this.container = new Container({ label: 'cosmos-labels' });
    stage.addChild(this.container);
  }

  /** Replaces all labels (also the way locale changes re-render text). */
  setLabels(defs: LabelDef[]): void {
    for (const entry of this.entries) entry.text.destroy();
    this.entries.length = 0;
    for (const def of defs) {
      const text = new Text({
        text: def.text,
        style: {
          fontFamily: this.fontFamily,
          fontSize: def.kind === 'year' ? 15 : 11.5,
          fontWeight: def.kind === 'year' ? '600' : '500',
          letterSpacing: def.kind === 'year' ? 1.2 : 0.4,
          fill: 0xffffff,
        },
      });
      text.anchor.set(0.5, 0.5);
      text.alpha = def.kind === 'year' ? 0.92 : 0.55;
      text.resolution = 2;
      this.container.addChild(text);
      this.entries.push({ def, text });
    }
    this.applyPalette(this.palette);
  }

  applyPalette(palette: Palette): void {
    this.palette = palette;
    for (const entry of this.entries) {
      entry.text.style.fill =
        entry.def.kind === 'year' ? rgbToHex(palette.text) : rgbToHex(palette.muted);
    }
  }

  /** Repositions every label; cheap at ~50 labels. `cursor` dims future milestones. */
  update(cursor = Infinity): void {
    const width = this.view.width || 1;
    const height = this.view.height || 1;
    for (const entry of this.entries) {
      const { def } = entry;
      const point = this.view.worldToScreen({ x: def.x, y: def.y, z: def.z }, this.scratch);
      if (!point || point.x < -40 || point.y < -30 || point.x > width + 40 || point.y > height + 30) {
        entry.text.visible = false;
        continue;
      }
      entry.text.visible = true;
      entry.text.position.set(point.x, point.y);
      const baseAlpha = def.kind === 'year' ? 0.92 : 0.55;
      entry.text.alpha = def.reveal === undefined || cursor >= def.reveal - 0.5 ? baseAlpha : baseAlpha * 0.28;
    }
  }

  dispose(): void {
    for (const entry of this.entries) entry.text.destroy();
    this.entries.length = 0;
    this.stage.removeChild(this.container);
    this.container.destroy({ children: true });
  }
}

function rgbToHex(rgb: readonly [number, number, number]): number {
  const toSrgb = (c: number): number =>
    Math.max(0, Math.min(255, Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055))));
  return (toSrgb(rgb[0]) << 16) | (toSrgb(rgb[1]) << 8) | toSrgb(rgb[2]);
}
