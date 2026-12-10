import { Ink, tone } from '../artwork/palette';
import { clamp } from '../utilities/math';
import { Grid } from './grid';

interface Sample {
  character: number;
  ink: Ink;
  light: number;
  opacity?: number;
  birth?: number;
}

interface Mark {
  col: number;
  row: number;
  character: number;
  ink: Ink;
  shade: number;
  opacity: number;
  birth: number;
}

export class Stamp {
  private readonly marks: Mark[] = [];
  private readonly mask: Uint8Array;
  private readonly extentX: number;
  private readonly extentY: number;
  private readonly stride: number;

  constructor(
    private readonly grid: Grid,
    width: number, height: number,
    sample: (x: number, y: number, col: number, row: number) => Sample | undefined,
  ) {
    this.extentX = Math.ceil(width / grid.stepX);
    this.extentY = Math.ceil(height / grid.stepY);
    this.stride = this.extentX * 2 + 1;
    this.mask = new Uint8Array(this.stride * (this.extentY * 2 + 1));
    for (let row = -this.extentY; row <= this.extentY; row++) {
      for (let col = -this.extentX; col <= this.extentX; col++) {
        const point = sample(col * grid.stepX, row * grid.stepY, col, row);
        if (!point?.character) continue;
        this.marks.push({
          col, row, character: point.character, ink: point.ink, shade: tone(point.light),
          opacity: point.opacity ?? 1, birth: point.birth ?? 0,
        });
        this.mask[this.index(col, row)] = 1;
      }
    }
  }

  paint(x: number, y: number, depth: number, growth: number, twist = 0, flutter = 0) {
    if (growth <= 0) return;
    const { grid } = this;
    const centerX = x / grid.stepX - 0.5;
    const centerY = y / grid.stepY - 0.5;
    const baseX = Math.round(centerX);
    const baseY = Math.round(centerY);
    const offsetX = centerX - baseX;
    const offsetY = centerY - baseY;
    const turnX = twist * grid.stepY / grid.stepX;
    const turnY = twist * grid.stepX / grid.stepY;
    const complete = growth >= 1;
    for (const mark of this.marks) {
      const fade = complete ? 1 : clamp((growth - mark.birth) * 7.5);
      if (fade <= 0) continue;
      const ripple = flutter * mark.birth * mark.birth;
      grid.put(baseX + mark.col, baseY + mark.row, depth, mark.character, mark.ink, mark.shade,
        mark.opacity, fade, offsetX - mark.row * turnX + mark.col * ripple,
        offsetY + mark.col * turnY + mark.row * ripple);
    }
  }

  contains(x: number, y: number) {
    const col = Math.round(x / this.grid.stepX);
    const row = Math.round(y / this.grid.stepY);
    if (Math.abs(col) > this.extentX || Math.abs(row) > this.extentY) return false;
    return this.mask[this.index(col, row)] === 1;
  }

  private index(col: number, row: number) {
    return (row + this.extentY) * this.stride + col + this.extentX;
  }
}
