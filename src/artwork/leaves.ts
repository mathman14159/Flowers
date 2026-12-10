import { density, glyph, Grid } from '../engine/grid';
import { Stamp } from '../engine/stamp';
import { smooth } from '../utilities/math';
import { texture } from '../utilities/random';
import { Ink } from './palette';

export interface LeafShape {
  length: number;
  width: number;
  angle: number;
  bend: number;
  light: number;
}

export function leaf(grid: Grid, shape: LeafShape, seed: number) {
  const { length, width, angle, bend, light } = shape;
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return new Stamp(grid, length + 1, length + 1, (x, y, col, row) => {
    const u = (x * cosine + y * sine) / length;
    if (u < -0.04 || u >= 1) return;
    const grain = texture(col, row, seed);
    const cross = y * cosine - x * sine;
    const rib = bend * Math.sin(u * Math.PI * 0.86) * u;
    const side = cross - rib;
    const serration = 0.91 + 0.09 * Math.cos(u * 63 + (side < 0 ? 1.4 : 0));
    const taper = Math.pow(Math.sin(Math.PI * Math.max(0, u)), 0.69) * (1.34 - u * 0.76);
    const breadth = width * taper * serration * (side < 0 ? 1 : 0.78);
    const distance = Math.abs(side);
    if (distance > Math.max(0.53, breadth)) return;
    const relative = distance / Math.max(0.53, breadth);
    const fold = 1 - smooth(0.32, 0.96, distance);
    const stripe = (u - relative * 0.195 - relative ** 2 * 0.057) * 8;
    const vein = 1 - smooth(0.04, 0.24, Math.abs(stripe - Math.round(stripe)));
    const edge = smooth(0.72, 1, relative);
    const main = angle * (cosine < 0 ? -1 : 1) > 0 ? glyph('\\') : glyph('/');
    return {
      character: fold > 0.7 && grain > 0.28 ? main : density(0.19 + grain * 0.46 + fold * 0.16 + vein * 0.18, '.:;irx+*%#'),
      ink: Ink.Leaf,
      light: light + (side < 0 ? 0.155 : -0.06) + fold * 0.35 + vein * 0.19 - edge * 0.09 + (grain - 0.5) * 0.27,
      opacity: 0.74 + (1 - edge) * 0.26,
      birth: Math.max(0, u) * 0.84,
    };
  });
}
