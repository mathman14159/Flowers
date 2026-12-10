import { Ink } from '../artwork/palette';
import { clamp } from '../utilities/math';

export const WORLD_WIDTH = 118;
export const WORLD_HEIGHT = 147;
export const GLYPHS = ' .,:;~_-=+*xvuoaiIltfrc/\\|(){}<>?sO0&%#@';
const glyphIndexes = new Map(Array.from(GLYPHS, (value, index) => [value, index]));

export function glyph(value: string) {
  return glyphIndexes.get(value) ?? 0;
}

export function density(value: number, ramp: string) {
  return glyph(ramp[Math.floor(clamp(value, 0, 0.9999) * ramp.length)]);
}

export class Grid {
  readonly stepX: number;
  readonly stepY: number;
  readonly active: Uint32Array;
  readonly layer: Int16Array;
  readonly character: Uint8Array;
  readonly foreground: Uint8Array;
  readonly shade: Uint8Array;
  readonly opacity: Float32Array;
  readonly reveal: Float32Array;
  readonly x: Float32Array;
  readonly y: Float32Array;
  count = 0;

  constructor(readonly columns: number, readonly rows: number) {
    this.stepX = WORLD_WIDTH / columns;
    this.stepY = WORLD_HEIGHT / rows;
    const length = columns * rows;
    this.active = new Uint32Array(length);
    this.layer = new Int16Array(length);
    this.character = new Uint8Array(length);
    this.foreground = new Uint8Array(length);
    this.shade = new Uint8Array(length);
    this.opacity = new Float32Array(length);
    this.reveal = new Float32Array(length);
    this.x = new Float32Array(length);
    this.y = new Float32Array(length);
  }

  clear() {
    for (let i = 0; i < this.count; i++) this.layer[this.active[i]] = 0;
    this.count = 0;
  }

  put(
    column: number, row: number, depth: number, character: number, ink: Ink, shade: number,
    opacity: number, reveal = 1, offsetX = 0, offsetY = 0,
  ) {
    if (!character || reveal * opacity < 0.045 ||
        column < 0 || column >= this.columns || row < 0 || row >= this.rows) return;
    const index = row * this.columns + column;
    const previous = this.layer[index];
    if (depth < previous || (previous && reveal * opacity < 0.28 && reveal < 0.68)) return;
    if (!previous) this.active[this.count++] = index;
    this.layer[index] = depth;
    this.character[index] = character;
    this.foreground[index] = ink;
    this.shade[index] = shade;
    this.opacity[index] = opacity;
    this.reveal[index] = reveal;
    this.x[index] = column + 0.5 + offsetX;
    this.y[index] = row + 0.5 + offsetY;
  }
}
