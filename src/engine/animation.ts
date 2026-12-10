import { settings } from '../config';
import { clamp } from '../utilities/math';

export const INTRO_END = 8;

export class Animation {
  time: number;
  paused = false;
  wind = 0;
  private gust = 0;
  private previous: number | undefined;
  private slowTime = 0;
  private readonly speed = clamp(settings.animationSpeed, 0.2, 4);

  constructor(public reduced: boolean) {
    this.time = this.beginsInBloom ? INTRO_END : 0;
  }

  get beginsInBloom() {
    return this.reduced || !settings.openingAnimation;
  }

  step(timestamp: number, frameThreshold: number) {
    const dt = this.previous === undefined ? 0 : Math.max(0, (timestamp - this.previous) / 1000);
    this.previous = timestamp;
    if (this.paused || this.reduced) return false;
    this.time += dt * this.speed;
    const windTime = Math.min(dt, 0.12);
    this.wind += (this.gust - this.wind) * (1 - Math.exp(-windTime * 5));
    this.gust *= Math.exp(-windTime * 1.8);

    // Measure sustained frame loss while ignoring isolated stalls and sleeping tabs.
    if (dt > 1 / frameThreshold && dt < 0.25) this.slowTime += dt;
    else this.slowTime = Math.max(0, this.slowTime - dt * 0.7);
    if (this.slowTime < 1.25) return false;
    this.slowTime = 0;
    return true;
  }

  stir(strength: number) {
    this.gust = clamp(this.gust * 0.52 + strength, -1.6, 1.6);
  }

  resetTimestamp() {
    this.previous = undefined;
  }

  replay() {
    this.time = this.beginsInBloom ? INTRO_END : 0;
    this.paused = false;
    this.wind = 0;
    this.gust = 0;
    this.slowTime = 0;
    this.resetTimestamp();
  }
}
