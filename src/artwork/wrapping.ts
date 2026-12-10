import { density, glyph, Grid } from '../engine/grid';
import { Stamp } from '../engine/stamp';
import { clamp, lerp, smooth } from '../utilities/math';
import { texture } from '../utilities/random';
import { Ink } from './palette';

type Coordinate = readonly [number, number];

const PAPER_X = 59;
const PAPER_Y = 117;
export const RIBBON_X = 59.2;
export const RIBBON_Y = 125.7;

interface Facet {
  points: readonly Coordinate[];
  light: number;
  slope: number;
}

const back: Facet[] = [
  { points: [[18, 92], [38, 99], [45, 93], [68, 126], [58, 132], [31, 112]], light: 0.36, slope: 0.78 },
  { points: [[96, 87], [90, 106], [75, 124], [62, 132], [55, 123], [69, 99], [83, 95]], light: 0.4, slope: -0.78 },
  { points: [[28, 97], [45, 93], [58, 109], [57, 128], [39, 113]], light: 0.26, slope: 0.88 },
  { points: [[83, 95], [96, 87], [89, 101], [77, 110], [67, 119], [69, 101]], light: 0.54, slope: -0.65 },
];

const front: Facet[] = [
  { points: [[30, 101], [49, 106], [62, 114], [79, 102], [91, 98], [81, 114], [70, 124], [62, 130],
    [68, 140], [57, 142], [51, 141], [49, 137], [55, 129], [45, 121], [35, 113]], light: 0.48, slope: 0.95 },
  { points: [[30, 101], [42, 110], [56, 118], [62, 129], [51, 123], [41, 118], [35, 113]], light: 0.67, slope: 0.76 },
  { points: [[42, 110], [49, 106], [62, 114], [66, 121], [61, 128], [56, 118]], light: 0.36, slope: 0.69 },
  { points: [[57, 120], [67, 110], [79, 102], [91, 98], [81, 114], [70, 124], [60, 131]], light: 0.59, slope: -0.75 },
  { points: [[61, 131], [67, 117], [81, 108], [91, 98], [81, 114], [70, 124]], light: 0.41, slope: -1.05 },
  { points: [[55, 129], [60, 129], [57, 138], [57, 142], [51, 141], [49, 137]], light: 0.69, slope: -1.45 },
  { points: [[60, 129], [62, 130], [68, 140], [57, 142], [57, 138]], light: 0.46, slope: 1.8 },
];

function inside(x: number, y: number, points: readonly Coordinate[]) {
  let contained = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[j];
    const [bx, by] = points[i];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) contained = !contained;
  }
  return contained;
}

function edge(x: number, y: number, points: readonly Coordinate[]) {
  let distance = Infinity;
  let line = '|';
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[j];
    const [bx, by] = points[i];
    const dx = bx - ax;
    const dy = by - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy));
    const d = (x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2;
    if (d >= distance) continue;
    distance = d;
    line = Math.abs(dy) < Math.abs(dx) * 0.23 ? '-' :
      Math.abs(dx) < Math.abs(dy) * 0.22 ? '|' : dx * dy < 0 ? '/' : '\\';
  }
  return { distance, line };
}

export function wrapping(grid: Grid, outer: boolean, seed: number) {
  const folds = outer ? front : back;
  return new Stamp(grid, 43, 34, (localX, localY, col, row) => {
    const x = localX + PAPER_X;
    const y = localY + PAPER_Y;
    const facet = folds.findLast((fold) => inside(x, y, fold.points));
    if (!facet) return;
    const grain = texture(col, row, seed);
    const border = edge(x, y, facet.points);
    const outline = border.distance < (outer ? 0.57 : 0.78) && grain > 0.16;
    const fiber = Math.cos((x - y * facet.slope) * 5.66 + Math.sin(y * 0.91)) * 0.5 + 0.5;
    const crease = 1 - smooth(0.13, 3.1, border.distance);
    const ribbonShadow = outer ? 0.13 * (1 - smooth(0, 15, Math.hypot(x - RIBBON_X, y - RIBBON_Y))) : 0;
    const light = facet.light + (grain - 0.5) * 0.24 + fiber * 0.13 + (outline ? 0.22 : crease * 0.13) - ribbonShadow;
    return {
      character: outline ? glyph(border.line) : density(0.18 + fiber * 0.27 + grain * 0.37, '.,:;frx+*%'),
      ink: outline ? Ink.PaperEdge : Ink.Paper,
      light,
      opacity: outer ? 1 : 0.91,
      birth: (1 - smooth(89, 136, y)) * 0.76 + grain * 0.07,
    };
  });
}

function cubic(a: Coordinate, b: Coordinate, c: Coordinate, d: Coordinate) {
  return Array.from({ length: 13 }, (_, i): Coordinate => {
    const t = i / 13;
    const m = 1 - t;
    return [
      m ** 3 * a[0] + 3 * m * m * t * b[0] + 3 * m * t * t * c[0] + t ** 3 * d[0],
      m ** 3 * a[1] + 3 * m * m * t * b[1] + 3 * m * t * t * c[1] + t ** 3 * d[1],
    ];
  });
}

const bowLeft = [
  ...cubic([0, 0], [-6, -7], [-15, -9], [-14, -3]),
  ...cubic([-14, -3], [-14, 3], [-8, 4], [0, 1]),
];
const leftOpening = [
  ...cubic([-2, 0], [-6, -4], [-12, -7], [-12, -3]),
  ...cubic([-12, -3], [-12, -0.7], [-8, 1], [-2, 0]),
];
const bowRight = [
  ...cubic([0, 0], [3, -5], [15, -10], [16, -4]),
  ...cubic([16, -4], [16, 1], [10, 3.5], [0, 1]),
];
const rightOpening = [
  ...cubic([2, 0], [7, -4], [13, -6], [13, -4]),
  ...cubic([13, -4], [13, -1.8], [8, 0.2], [2, 0]),
];
const tailLeft = [
  ...cubic([-1.8, -0.1], [-3, 4], [-8, 5], [-11, 11]),
  [-8, 9.8], [-7.4, 12.2],
  ...cubic([-7.4, 12.2], [-6.5, 8], [-2, 7.4], [1, 1]),
] as const;
const tailRight = [
  ...cubic([1, -0.2], [4.2, 2.9], [6, 5], [11.4, 6.7]),
  [9.1, 7.4], [10, 9.9],
  ...cubic([10, 9.9], [5, 7.8], [2.4, 5.8], [-0.8, 1]),
] as const;
const band = [[-5.3, -0.8], [-0.5, 0.2], [6.5, -1.1], [5.6, 2], [0, 3.4], [-5.7, 2.2]] as const;

const ribbonFacets = [
  { points: bowLeft, opening: leftOpening, light: 0.59 },
  { points: bowRight, opening: rightOpening, light: 0.74 },
  { points: tailLeft, light: 0.56 },
  { points: tailRight, light: 0.49 },
  { points: band, light: 0.42 },
];

export function ribbon(grid: Grid, seed: number) {
  return new Stamp(grid, 18, 15, (worldX, worldY, col, row) => {
    const x = worldX / 1.07;
    const y = worldY / 1.15;
    const grain = texture(col, row, seed);
    const knot = (x / 2.87) ** 2 + ((y - 0.38 - 0.19 * x) / 2.34) ** 2;
    if (knot <= 1) return {
      character: density(0.59 + grain * 0.41, '.:;x*%#@'),
      ink: Ink.Ribbon,
      light: lerp(0.91, 0.52, knot) + (grain - 0.5) * 0.18,
      birth: grain * 0.12,
    };
    const facet = ribbonFacets.findLast(({ points, opening }) =>
      inside(x, y, points) && (!opening || !inside(x, y, opening)));
    if (!facet) return;
    const border = edge(x, y, facet.points);
    const piping = border.distance < 0.58;
    return {
      character: piping ? glyph(border.line) : density(0.51 + grain * 0.45, '.:;=xo*#@'),
      ink: Ink.Ribbon,
      light: facet.light + (grain - 0.5) * 0.24 + (piping ? 0.27 : 0.08),
      birth: Math.min(0.84, Math.hypot(x, y) * 0.046 + grain * 0.08),
    };
  });
}

export function drawWrapping(paper: Stamp, depth: number, progress: number) {
  paper.paint(PAPER_X, PAPER_Y, depth, progress);
}
