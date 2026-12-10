import { glyph, Grid } from '../engine/grid';
import { clamp, lerp } from '../utilities/math';
import { Ink, tone } from './palette';

export const STEM_BASE = 138;
const upRight = glyph('/');
const upLeft = glyph('\\');
const upright = glyph('|');
const grain = glyph(':');

export interface Stem {
  root: number;
  bend: number;
  radius: number;
}

export function stemX(stem: Stem, headX: number, progress: number) {
  const bow = Math.sin(progress * Math.PI);
  return lerp(stem.root, headX, progress) + stem.bend * bow * (1 - progress * 0.44);
}

export function drawStem(grid: Grid, stem: Stem, headX: number, headY: number, growth: number, depth: number) {
  if (growth <= 0) return;
  const top = headY + 2.25;
  const span = STEM_BASE - top;
  const last = Math.floor(STEM_BASE / grid.stepY);
  const first = Math.floor((STEM_BASE - growth * span) / grid.stepY);
  for (let row = last; row >= first; row--) {
    const y = (row + 0.5) * grid.stepY;
    const u = clamp((STEM_BASE - y) / span);
    const x = stemX(stem, headX, u);
    const rise = x - stemX(stem, headX, clamp(u - grid.stepY / span));
    const main = rise > grid.stepX * 0.43 ? upRight : rise < -grid.stepX * 0.43 ? upLeft : upright;
    const center = x / grid.stepX - 0.5;
    const column = Math.round(center);
    const width = stem.radius * (1 - u * 0.38);
    const fade = growth === 1 ? 1 : clamp((growth - u) * 32 + 0.35);
    grid.put(column, row, depth, main, Ink.Stem, tone(0.7 - u * 0.18), 0.96, fade, center - column);
    for (let side = -1; side <= 1; side += 2) {
      const distance = Math.abs(column + side - center) * grid.stepX;
      const opacity = clamp((width - distance + 0.35) / 0.64);
      grid.put(column + side, row, depth, side < 0 ? main : grain,
        Ink.Stem, tone(side < 0 ? 0.48 : 0.33), opacity, fade);
    }
  }
}
