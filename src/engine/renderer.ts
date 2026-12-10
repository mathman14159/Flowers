import { palette, TONES } from '../artwork/palette';
import { settings } from '../config';
import { clamp } from '../utilities/math';
import { GLYPHS, Grid, WORLD_HEIGHT, WORLD_WIDTH } from './grid';

const ATLAS_COLUMNS = 48;
const ALPHA_STEPS = 24;
const FONT = '"Cascadia Mono", Consolas, "Liberation Mono", monospace';

export class Renderer {
  private readonly context: CanvasRenderingContext2D;
  private readonly atlas = document.createElement('canvas');
  private readonly atlasContext: CanvasRenderingContext2D;
  private readonly ready = new Uint8Array(palette.length * GLYPHS.length);
  private readonly buckets = new Int32Array(ALPHA_STEPS + 1);
  private nextInBucket = new Int32Array(0);
  private tileWidth = 0;
  private tileHeight = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d');
    const atlasContext = this.atlas.getContext('2d');
    if (!context || !atlasContext) throw new Error('This browser could not create a 2D canvas.');
    this.context = context;
    this.atlasContext = atlasContext;
  }

  resize(width: number, height: number, quality: number, previous?: Grid) {
    const ratio = Math.min(window.devicePixelRatio || 1, 3, Math.sqrt(2_400_000 / (width * height)));
    const backingScale = Math.max(1, ratio * Math.min(1, quality / 0.98));
    const pixelsX = Math.max(1, Math.round(width * backingScale));
    const pixelsY = Math.max(1, Math.round(height * backingScale));
    const detail = clamp(settings.characterDensity, 0.7, 1.4) * quality;
    const columns = Math.round(clamp(90 + width * 0.1, 105, 163) * detail);
    const rows = Math.round(columns * WORLD_HEIGHT / WORLD_WIDTH * 0.59);
    const grid = previous?.columns === columns ? previous : new Grid(columns, rows);
    if (grid !== previous) this.nextInBucket = new Int32Array(columns * rows);
    if (grid !== previous || pixelsX !== this.canvas.width || pixelsY !== this.canvas.height) {
      this.canvas.width = pixelsX;
      this.canvas.height = pixelsY;
      this.context.imageSmoothingEnabled = false;
      this.prepareAtlas(pixelsX / columns, pixelsY / rows);
    }
    return grid;
  }

  paint(grid: Grid, overlay: Grid) {
    this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.draw(grid);
    this.draw(overlay);
  }

  private draw(grid: Grid) {
    if (!grid.count) return;
    const { context, canvas, tileWidth, tileHeight } = this;
    const cellX = canvas.width / grid.columns;
    const cellY = canvas.height / grid.rows;
    const { buckets, nextInBucket } = this;
    buckets.fill(-1);
    // Consecutive draws with the same opacity let Canvas batch the shared atlas texture.
    for (let i = grid.count - 1; i >= 0; i--) {
      const index = grid.active[i];
      const opacity = Math.round(grid.opacity[index] * grid.reveal[index] * ALPHA_STEPS);
      nextInBucket[index] = buckets[opacity];
      buckets[opacity] = index;
    }
    for (let opacity = 1; opacity <= ALPHA_STEPS; opacity++) {
      if (buckets[opacity] === -1) continue;
      context.globalAlpha = opacity / ALPHA_STEPS;
      for (let index = buckets[opacity]; index !== -1; index = nextInBucket[index]) {
        const color = grid.foreground[index] * TONES + grid.shade[index];
        const character = grid.character[index];
        const slot = color * GLYPHS.length + character;
        const sourceX = (slot % ATLAS_COLUMNS) * tileWidth;
        const sourceY = Math.floor(slot / ATLAS_COLUMNS) * tileHeight;
        if (!this.ready[slot]) this.rasterize(slot, character, color, sourceX, sourceY);
        context.drawImage(this.atlas, sourceX, sourceY, tileWidth, tileHeight,
          Math.round(grid.x[index] * cellX - tileWidth / 2), Math.round(grid.y[index] * cellY - tileHeight / 2),
          tileWidth, tileHeight);
      }
    }
  }

  private prepareAtlas(cellX: number, cellY: number) {
    const size = Math.min(cellY * 1.015, cellX / 0.59);
    this.tileWidth = Math.ceil(cellX + 3);
    this.tileHeight = Math.ceil(cellY + 4);
    this.atlas.width = ATLAS_COLUMNS * this.tileWidth;
    this.atlas.height = Math.ceil(this.ready.length / ATLAS_COLUMNS) * this.tileHeight;
    this.atlasContext.font = '600 ' + size + 'px ' + FONT;
    this.atlasContext.textAlign = 'center';
    this.atlasContext.textBaseline = 'middle';
    this.ready.fill(0);
  }

  private rasterize(slot: number, character: number, color: number, x: number, y: number) {
    this.atlasContext.fillStyle = palette[color];
    this.atlasContext.fillText(GLYPHS[character], x + this.tileWidth / 2, y + this.tileHeight / 2);
    this.ready[slot] = 1;
  }
}
