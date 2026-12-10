import { density, glyph, Grid } from '../engine/grid';
import { Stamp } from '../engine/stamp';
import { smooth } from '../utilities/math';
import { texture } from '../utilities/random';
import { Ink } from './palette';
import { petals, samplePetals } from './petals';

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export interface FlowerShape {
  radius: number;
  face: number;
  tilt: number;
  disk: number;
}

export function sunflower(grid: Grid, shape: FlowerShape, seed: number) {
  const { radius, face, tilt, disk } = shape;
  const ring = petals(radius, disk, seed);
  const cosine = Math.cos(tilt);
  const sine = Math.sin(tilt);
  const seedCount = Math.round(disk * disk * 2.9);
  const spiral = Array.from({ length: seedCount }, (_, i) => {
    const distance = Math.sqrt((i + 0.55) / seedCount) * disk * 0.97;
    const angle = i * GOLDEN_ANGLE + tilt * 3;
    return { x: distance * Math.cos(angle), y: distance * Math.sin(angle) };
  });

  return new Stamp(grid, radius * 1.1, radius * 1.1, (worldX, worldY, col, row) => {
    const x = cosine * worldX + sine * worldY;
    const y = (cosine * worldY - sine * worldX) / face;
    const distance = Math.hypot(x, y);
    if (distance > radius * 1.08) return;
    const grain = texture(col, row, seed);
    const angle = Math.atan2(y, x);
    const edge = disk * (1 + 0.024 * Math.sin(angle * 11) + 0.023 * Math.cos(angle * 7 + 0.8));
    if (distance > edge * 1.05) return samplePetals(ring, x, y, grain);

    const radial = distance / edge;
    const estimated = Math.min(seedCount - 1, Math.floor((distance / (disk * 0.97)) ** 2 * seedCount));
    let dot = Infinity;
    let closest = 0;
    for (let i = Math.max(0, estimated - 36); i < Math.min(seedCount, estimated + 37); i++) {
      const mark = spiral[i];
      const d = (mark.x - x) ** 2 + (mark.y - y) ** 2;
      if (d >= dot) continue;
      dot = d;
      closest = i;
    }
    const kernel = 1 - smooth(0.037, 0.52, dot);
    const seeds = 0.23 + kernel * 0.42 + grain * 0.28;
    const seedGrain = texture(closest, seed, 691);
    const rim = smooth(0.77, 1.02, radial);
    const husk = radial > 0.87 + grain * 0.07;
    const lighting = (0.11 - (x * 0.58 + y * 0.72) / disk * 0.09) * rim;
    return {
      character: seedGrain > 0.89 && kernel > 0.62 ? glyph('o') : density(seeds, '.:;ixo0%#@'),
      ink: husk ? Ink.Husk : Ink.Seed,
      light: (husk ? 0.24 : 0.13) + rim * 0.3 + kernel * 0.14 + lighting + seedGrain * 0.21,
      birth: 0.015 + radial * 0.17 + grain * 0.015,
    };
  });
}
