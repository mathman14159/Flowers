import { settings } from '../config';
import { Grid, WORLD_WIDTH } from '../engine/grid';
import type { BurstKind } from '../engine/particles';
import type { Stamp } from '../engine/stamp';
import { clamp, smooth } from '../utilities/math';
import { leaf, type LeafShape } from './leaves';
import { drawStem, STEM_BASE, stemX, type Stem } from './stems';
import { sunflower, type FlowerShape } from './sunflower';
import { drawWrapping, ribbon, RIBBON_X, RIBBON_Y, wrapping } from './wrapping';

interface Foliage extends LeafShape {
  y: number;
  depth: number;
}

interface Bloom extends FlowerShape {
  x: number;
  y: number;
  depth: number;
  start: number;
  duration: number;
  stem: Stem;
  foliage: Foliage[];
}

function frond(y: number, length: number, width: number, angle: number, bend: number, light: number, depth: number) {
  return { y, length, width, angle, bend, light, depth };
}

const arrangements: Bloom[] = [
  {
    x: 58.9, y: 54.4, radius: 25.9, face: 0.94, tilt: -0.11, disk: 10.95, depth: 52, start: 3.05, duration: 2.63,
    stem: { root: 59, bend: -9, radius: 1.48 },
    foliage: [
      frond(93, 25, 6.7, -2.63, 4.1, 0.51, 27),
      frond(103, 28, 7, -0.46, -3.6, 0.58, 30),
      frond(112, 15, 3.8, -2.9, 2.2, 0.38, 22),
    ],
  },
  {
    x: 62.9, y: 23.8, radius: 21.4, face: 0.91, tilt: 0.20, disk: 9, depth: 40, start: 3.51, duration: 2.45,
    stem: { root: 62, bend: 10.9, radius: 1.36 },
    foliage: [
      frond(82, 21, 5.5, -0.49, -2.2, 0.34, 16),
      frond(99, 23, 6.7, -2.19, 3.1, 0.37, 18),
    ],
  },
  {
    x: 28.1, y: 39.9, radius: 19.2, face: 0.87, tilt: -0.39, disk: 8.5, depth: 43, start: 3.3, duration: 2.33,
    stem: { root: 52.6, bend: -6.5, radius: 1.19 },
    foliage: [
      frond(69, 17.8, 4.8, -2.10, 2.7, 0.36, 17),
      frond(95, 22.5, 5.8, -2.86, 3.4, 0.55, 29),
    ],
  },
  {
    x: 92.8, y: 41.5, radius: 19.2, face: 0.79, tilt: 0.41, disk: 7.9, depth: 44, start: 3.55, duration: 2.39,
    stem: { root: 65.2, bend: 7.8, radius: 1.22 },
    foliage: [
      frond(70, 17.5, 5.2, -0.56, -2.6, 0.52, 19),
      frond(100, 21, 6, -0.29, -3, 0.38, 19),
    ],
  },
  {
    x: 21.7, y: 69.6, radius: 17.3, face: 0.81, tilt: -0.38, disk: 7.0, depth: 48, start: 3.42, duration: 2.29,
    stem: { root: 54.2, bend: -12.4, radius: 1.16 },
    foliage: [
      frond(84, 19.6, 5.7, 2.82, 5.3, 0.57, 26),
      frond(97, 19.9, 5.6, -1.35, -3.3, 0.41, 20),
    ],
  },
  {
    x: 93.2, y: 71.6, radius: 18.9, face: 0.86, tilt: 0.24, disk: 8.4, depth: 49, start: 3.24, duration: 2.43,
    stem: { root: 64.2, bend: 11.1, radius: 1.33 },
    foliage: [
      frond(86, 17.6, 5, 0.44, -3.5, 0.58, 28),
      frond(99, 20.7, 5.1, -2.8, 2.4, 0.34, 21),
      frond(109, 18.3, 4.4, -0.72, -2.7, 0.55, 31),
    ],
  },
  {
    x: 59.9, y: 85, radius: 14.5, face: 0.78, tilt: 0.14, disk: 6.0, depth: 57, start: 3.73, duration: 2.24,
    stem: { root: 56.6, bend: 3.6, radius: 1.14 },
    foliage: [frond(104, 17, 4.8, -2.86, 2.9, 0.55, 31)],
  },
  {
    x: 39, y: 23, radius: 10.8, face: 0.62, tilt: -0.39, disk: 4.4, depth: 39, start: 3.45, duration: 2.18,
    stem: { root: 54.5, bend: -7.8, radius: 0.96 }, foliage: [],
  },
  {
    x: 78, y: 26, radius: 10.5, face: 0.64, tilt: 0.38, disk: 4.5, depth: 41, start: 3.65, duration: 2.21,
    stem: { root: 62.4, bend: 8.3, radius: 0.95 }, foliage: [],
  },
  {
    x: 44, y: 81.3, radius: 9, face: 0.8, tilt: -0.43, disk: 3.8, depth: 55, start: 3.66, duration: 2.15,
    stem: { root: 54.2, bend: -4.4, radius: 0.91 }, foliage: [],
  },
  {
    x: 76, y: 86.5, radius: 10.1, face: 0.76, tilt: 0.31, disk: 4.2, depth: 54, start: 3.75, duration: 2.18,
    stem: { root: 64.2, bend: 4.7, radius: 0.9 }, foliage: [],
  },
  {
    x: 37.5, y: 60.5, radius: 10.7, face: 0.79, tilt: -0.26, disk: 4.6, depth: 50, start: 3.59, duration: 2.26,
    stem: { root: 57.2, bend: -7, radius: 0.94 }, foliage: [],
  },
];

function layout(count: number): Bloom[] {
  const [center, tall, left, right] = arrangements;
  if (count === 1) return [{ ...center, y: 47, radius: 31, disk: 12.8 }];
  if (count === 2) return [{ ...center, x: 48, y: 56 }, { ...tall, x: 77, y: 35 }];
  if (count === 3) return [
    { ...center, y: 64 },
    { ...left, x: 37, y: 40 },
    { ...right, x: 80, y: 33 },
  ];
  return arrangements.slice(0, count);
}

interface Head {
  spec: Bloom;
  mark: Stamp;
  foliage: { spec: Foliage; mark: Stamp }[];
  index: number;
  x: number;
  y: number;
  growth: number;
}

export class Bouquet {
  private readonly heads: Head[];
  private readonly innerPaper: Stamp;
  private readonly outerPaper: Stamp;
  private readonly bow: Stamp;
  private bowGrowth = 0;
  private readonly wind = clamp(settings.windIntensity, 0, 2.5);

  constructor(private readonly grid: Grid) {
    const count = Math.round(clamp(settings.sunflowerCount, 1, arrangements.length));
    this.heads = layout(count).map((spec, index) => {
      const seed = settings.seed + index * 4747;
      return {
        spec, index, x: spec.x, y: spec.y, growth: 0,
        mark: sunflower(grid, spec, seed),
        foliage: spec.foliage.map((shape, j) => ({ spec: shape, mark: leaf(grid, shape, seed + j * 1213) })),
      };
    }).sort((a, b) => a.spec.depth - b.spec.depth);
    this.innerPaper = wrapping(grid, false, settings.seed + 8333);
    this.outerPaper = wrapping(grid, true, settings.seed + 1813);
    this.bow = ribbon(grid, settings.seed + 8573);
  }

  paint(time: number, breeze: number, reduced: boolean) {
    const wind = reduced ? 0 : this.wind * (0.76 + 0.24 * smooth(2, 6, time));
    drawWrapping(this.innerPaper, 7, smooth(1.54, 2.86, time));
    for (const head of this.heads) {
      const { spec, index } = head;
      const phase = index * 1.17;
      const sway = Math.sin(time * 0.71 + phase) * 0.76 + Math.sin(time * 0.37 + phase * 1.78) * 0.56;
      const margin = spec.radius * 1.13 + 0.7;
      head.x = clamp(spec.x + (sway + breeze * (0.87 + index % 3 * 0.14)) * wind, margin, WORLD_WIDTH - margin);
      head.y = spec.y + Math.sin(time * 0.69 + phase + 1.3) * wind * 0.46;
      head.growth = clamp((time - spec.start) / spec.duration);
      const growth = smooth(1.01 + index % 4 * 0.095, 2.68 + index % 5 * 0.071, time);
      drawStem(this.grid, spec.stem, head.x, head.y, growth, 9 + index % 6);
      for (const { spec: shape, mark } of head.foliage) {
        const u = (STEM_BASE - shape.y) / (STEM_BASE - head.y - 2.25);
        const spread = smooth(u - 0.035, u + 0.49, growth) * smooth(1.31, 2.5, time);
        const x = stemX(spec.stem, head.x, u);
        const curl = (Math.sin(time * 1.02 + phase + shape.y * 0.06) * 0.016 + breeze * 0.014) * wind;
        mark.paint(x, shape.y, shape.depth, spread, curl);
      }
    }
    drawWrapping(this.outerPaper, 24, smooth(1.9, 2.98, time));
    this.bowGrowth = smooth(2.33, 3, time);
    this.bow.paint(RIBBON_X, RIBBON_Y, 37, this.bowGrowth);

    for (const head of this.heads) {
      const turn = (Math.sin(time * 0.77 + head.index * 1.93) * 0.013 + breeze * 0.013) * wind;
      const flutter = Math.sin(time * 1.29 + head.index * 1.57) * wind * 0.035;
      head.mark.paint(head.x, head.y, head.spec.depth, head.growth, turn, flutter);
    }
  }

  hit(x: number, y: number): BurstKind | undefined {
    for (let i = this.heads.length - 1; i >= 0; i--) {
      const head = this.heads[i];
      if (head.growth >= 0.43 && head.mark.contains(x - head.x, y - head.y)) return 'flower';
    }
    if (this.bowGrowth > 0.65 && this.bow.contains(x - RIBBON_X, y - RIBBON_Y)) return 'ribbon';
  }
}
