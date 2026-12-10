import { Ink, tone } from '../artwork/palette';
import { settings } from '../config';
import { clamp, lerp, smooth, TAU } from '../utilities/math';
import { seededRandom } from '../utilities/random';
import { glyph, Grid, WORLD_HEIGHT, WORLD_WIDTH } from './grid';

const pin = glyph('.');
const dash = glyph(':');
const plus = glyph('+');
const star = glyph('*');
const ray = glyph('-');

const accents = [
  { x: 16, y: 25, phase: 0.2, span: true },
  { x: 94, y: 15, phase: 3.3, span: false },
  { x: 110, y: 26, phase: 1.3, span: true },
  { x: 4, y: 51, phase: 4.7, span: false },
  { x: 11, y: 101, phase: 5.8, span: true },
  { x: 105, y: 108, phase: 2.8, span: true },
  { x: 28, y: 127, phase: 4.1, span: false },
  { x: 84, y: 132, phase: 1.8, span: false },
];

export type BurstKind = 'flower' | 'ribbon';

interface Mote {
  x: number;
  y: number;
  rise: number;
  phase: number;
  drift: number;
  light: number;
  feature: boolean;
}

interface Burst {
  x: number;
  y: number;
  dx: number;
  dy: number;
  start: number;
  life: number;
  light: number;
  character: number;
}

export class Particles {
  private readonly density = clamp(settings.particleDensity, 0, 2.5);
  private readonly motes: Mote[] = [];
  private readonly bursts: Burst[] = [];
  private random = seededRandom(settings.seed + 4899);

  constructor() {
    const random = seededRandom(settings.seed + 7919);
    const count = Math.round(this.density * 59);
    for (let i = 0; i < count; i++) {
      this.motes.push({
        x: lerp(2.5, WORLD_WIDTH - 2.5, random()),
        y: lerp(5, WORLD_HEIGHT - 5, random()),
        rise: lerp(0.38, 1.68, random()),
        phase: random() * TAU,
        drift: lerp(0.35, 2.2, random()),
        light: lerp(0.34, 0.89, random()),
        feature: i % 9 === 0,
      });
    }
  }

  burst(x: number, y: number, time: number, kind: BurstKind) {
    const count = Math.round((kind === 'ribbon' ? 15 : 23) * this.density);
    for (let i = 0; i < count; i++) {
      const angle = this.random() * TAU;
      const speed = lerp(4, kind === 'ribbon' ? 17 : 35, this.random());
      const spread = kind === 'ribbon' ? 5 : 7;
      this.bursts.push({
        x: x + Math.cos(angle) * spread * this.random(),
        y: y + Math.sin(angle) * spread * this.random(),
        dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed - 4,
        start: time, life: lerp(0.62, 1.58, this.random()),
        light: lerp(0.6, 1, this.random()), character: i % 5 === 0 ? star : i % 3 === 0 ? plus : pin,
      });
    }
    if (this.bursts.length > 144) this.bursts.splice(0, this.bursts.length - 144);
  }

  clear() {
    this.bursts.length = 0;
    this.random = seededRandom(settings.seed + 4899);
  }

  paintAir(grid: Grid, time: number, wind: number, reduced: boolean, quality: number) {
    const t = reduced ? 9 : time;
    const opening = smooth(0.12, 1.1, t);
    const reveal = smooth(5.95, 7.8, t);
    const count = Math.round(this.motes.length * quality * (reduced ? 0.68 : 1));
    for (let i = 0; i < count; i++) {
      const mote = this.motes[i];
      const x = mote.x + Math.sin(t * 0.39 + mote.phase) * mote.drift + wind * 0.8;
      const y = 4 + ((mote.y - 4 - (t * mote.rise) % 139 + 139) % 139);
      const pulse = Math.sin(t * 0.92 + mote.phase) * 0.5 + 0.5;
      const border = smooth(4, 11, y) * (1 - smooth(136, 143, y));
      const visible = opening * border * (i < 13 ? 0.73 : reveal * 0.92) * (0.35 + pulse * 0.65);
      const twinkle = mote.feature && pulse > 0.89 && reveal > 0.6;
      this.mark(grid, x, y, twinkle ? 4 : 2, twinkle ? star : pulse > 0.8 ? dash : pin, mote.light, visible);
    }

    const accentFade = reveal * Math.min(1, this.density);
    if (accentFade > 0) {
      for (const accent of accents) {
        const pulse = (0.5 + Math.cos(t * 0.57 + accent.phase) * 0.5) ** 3;
        const alpha = (0.25 + pulse * 0.59) * accentFade;
        const x = accent.x + Math.sin(t * 0.3 + accent.phase) * 1.02;
        const y = accent.y + Math.cos(t * 0.24 + accent.phase) * 0.9;
        this.mark(grid, x, y, 5, accent.span ? plus : star, 0.79, alpha);
        if (accent.span && pulse > 0.34) {
          this.mark(grid, x - grid.stepX * 1.45, y, 5, ray, 0.61, alpha * 0.64);
          this.mark(grid, x + grid.stepX * 1.45, y, 5, ray, 0.61, alpha * 0.64);
          this.mark(grid, x, y + grid.stepY * 1.12, 5, pin, 0.64, alpha * 0.63);
        }
      }
    }
  }

  paintBursts(grid: Grid, time: number) {
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const burst = this.bursts[i];
      const age = time - burst.start;
      if (age >= burst.life) {
        this.bursts.splice(i, 1);
        continue;
      }
      const travel = (1 - Math.exp(-age * 2.3)) / 2.3;
      const fade = smooth(0, 0.12, age) * (1 - smooth(0.15, burst.life, age));
      this.mark(grid, burst.x + burst.dx * travel, burst.y + burst.dy * travel + age * age * 2.6,
        1, burst.character, burst.light, fade);
    }
  }

  private mark(grid: Grid, x: number, y: number, depth: number, character: number, light: number, opacity: number) {
    const column = Math.floor(x / grid.stepX);
    const row = Math.floor(y / grid.stepY);
    grid.put(column, row, depth, character, Ink.Spark, tone(light), opacity, 1,
      x / grid.stepX - column - 0.5, y / grid.stepY - row - 0.5);
  }
}
