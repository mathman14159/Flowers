import { density, glyph } from '../engine/grid';
import { clamp, lerp, smooth, TAU } from '../utilities/math';
import { seededRandom } from '../utilities/random';
import { Ink } from './palette';

interface Petal {
  x: number;
  y: number;
  root: number;
  length: number;
  width: number;
  bend: number;
  curl: number;
  warmth: number;
  light: number;
  strand: number;
  inner: boolean;
}

export function petals(radius: number, disk: number, seed: number) {
  const random = seededRandom(seed);
  const result: Petal[] = [];
  for (const inner of [false, true]) {
    const count = Math.round((inner ? 11 : 14) + radius * 0.38);
    const phase = random() * TAU;
    for (let i = 0; i < count; i++) {
      const angle = phase + (i + lerp(-0.24, 0.24, random())) * TAU / count;
      const root = disk * lerp(0.65, 0.79, random());
      const tip = radius * lerp(inner ? 0.69 : 0.9, inner ? 0.92 : 1.07, random());
      const x = Math.cos(angle);
      const y = Math.sin(angle);
      const strand = Math.abs(y) < 0.34 ? '-' : Math.abs(x) < 0.32 ? '|' : x * y < 0 ? '/' : '\\';
      result.push({
        x, y,
        root,
        length: tip - root,
        width: radius * lerp(inner ? 0.071 : 0.082, inner ? 0.105 : 0.126, random()),
        bend: radius * lerp(-0.09, 0.115, random()),
        curl: radius * lerp(-0.075, 0.09, random()),
        warmth: random(),
        light: (inner ? 0.045 : -0.065) + lerp(-0.08, 0.105, random()) - (x * 0.6 + y * 0.8) * 0.1,
        strand: glyph(strand),
        inner,
      });
    }
  }
  return result;
}

export function samplePetals(petals: Petal[], x: number, y: number, grain: number) {
  let score = 0;
  let hit: Petal | undefined;
  let lengthwise = 0;
  let crosswise = 0;
  for (const petal of petals) {
    const projection = x * petal.x + y * petal.y;
    const u = (projection - petal.root) / petal.length;
    if (u <= 0 || u >= 1) continue;
    const axis = x * -petal.y + y * petal.x;
    const lateral = axis - petal.bend * u * u - petal.curl * u * (1 - u);
    if (Math.abs(lateral) > petal.width * 1.12) continue;
    const taper = Math.pow(Math.sin(Math.PI * u), 0.72) * (1.13 - u * 0.29);
    const v = lateral / (petal.width * taper);
    const coverage = 1 - Math.abs(v);
    if (coverage <= 0) continue;
    const surface = coverage + (petal.inner ? 0.31 : 0);
    if (surface <= score) continue;
    score = surface;
    hit = petal;
    lengthwise = u;
    crosswise = v;
  }
  if (!hit) return;

  const u = lengthwise;
  const v = crosswise;
  const margin = 1 - Math.abs(v);
  const vein = 1 - smooth(0.02, 0.48, Math.abs(v + 0.23));
  const contour = smooth(0.03, 0.3, margin);
  const lamp = smooth(0.16, 0.79, u);
  const gold = 0.25 + 0.39 * lamp + 0.22 * vein
    + 0.085 * contour - 0.12 * v + hit.light + (grain - 0.5) * 0.17;
  const fill = clamp(0.16 + 0.35 * contour + 0.18 * vein + 0.29 * grain - 0.12 * smooth(0.82, 1, u));
  return {
    character: vein > 0.78 && grain > 0.18 && u > 0.24 && u < 0.83 ?
      hit.strand : density(fill, '.:;irx+*%#@'),
    ink: hit.warmth < (hit.inner ? 0.29 : 0.66) ? Ink.Amber : Ink.Gold,
    light: gold,
    opacity: 0.79 + contour * 0.21,
    birth: 0.24 + (hit.inner ? 0.53 : 0.61) * u + hit.warmth * 0.018,
  };
}
