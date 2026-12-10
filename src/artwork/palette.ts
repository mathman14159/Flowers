import { settings } from '../config';
import { clamp, lerp } from '../utilities/math';

export const TONES = 12;
export const enum Ink {
  Gold,
  Amber,
  Seed,
  Husk,
  Leaf,
  Stem,
  Paper,
  PaperEdge,
  Ribbon,
  Spark,
}

function rgb(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function ramp(...stops: string[]) {
  const colors = stops.map(rgb);
  return Array.from({ length: TONES }, (_, index) => {
    const position = (index / (TONES - 1)) * (colors.length - 1);
    const lower = Math.min(Math.floor(position), colors.length - 2);
    const channels = colors[lower].map((channel, i) =>
      Math.round(lerp(channel, colors[lower + 1][i], position - lower)));
    return 'rgb(' + channels.join(',') + ')';
  });
}

const c = settings.colors;
export const palette = [
  ...ramp('#653709', c.petalShadow, c.petalGold, c.petalLight, '#fff6be'),
  ...ramp('#502909', '#925410', c.petalAmber, c.petalGold, c.petalLight),
  ...ramp('#241608', c.seedDark, c.seedLight, '#d9aa63'),
  ...ramp('#482607', '#8e511c', c.seedLight, c.petalAmber),
  ...ramp('#172917', c.greenDark, c.greenLeaf, c.greenLight),
  ...ramp('#1d2c13', '#3a5c29', c.greenLeaf, c.greenLight),
  ...ramp('#312419', '#554029', '#89704e', c.paper),
  ...ramp('#382a1a', '#73563a', '#a58962', c.paper),
  ...ramp('#4c3218', '#887047', c.ribbon, '#fff0b0'),
  ...ramp('#543814', '#a57833', c.petalAmber, '#ffe5a4'),
];

export function tone(value: number) {
  return Math.round(clamp(value) * (TONES - 1));
}
