import { Bouquet } from './artwork/bouquet';
import { dedication, graphemes, settings } from './config';
import { Animation } from './engine/animation';
import { Grid, WORLD_HEIGHT, WORLD_WIDTH } from './engine/grid';
import { Particles } from './engine/particles';
import { Renderer } from './engine/renderer';
import { clamp, smooth } from './utilities/math';
import './styles.css';

const canvas = document.querySelector<HTMLCanvasElement>('#bouquet')!;
const title = document.querySelector<HTMLElement>('.masthead')!;
const caption = document.querySelector<HTMLElement>('.dedication')!;
const ambient = document.querySelector<HTMLElement>('.ambient')!;
const typing = document.querySelector<HTMLElement>('.message-typing')!;
const measure = document.querySelector<HTMLElement>('.message-measure')!;
const fullMessage = document.querySelector<HTMLElement>('.message-accessible')!;
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const animation = new Animation(motionPreference.matches);
const renderer = new Renderer(canvas);
const particles = new Particles();

const gift = dedication(location.search);
const letters = graphemes(gift.message);
measure.textContent = gift.message;
fullMessage.textContent = gift.message;
measure.parentElement!.hidden = !gift.message;

const recipient = document.querySelector<HTMLElement>('.recipient')!;
const sender = document.querySelector<HTMLElement>('.sender')!;
recipient.textContent = 'For ' + gift.recipient;
sender.textContent = '— ' + gift.sender;
recipient.hidden = !gift.recipient;
sender.hidden = !gift.sender;

document.documentElement.style.setProperty('--background', settings.colors.background);
document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = settings.colors.background;

let grid: Grid | undefined;
let burstGrid: Grid | undefined;
let bouquet: Bouquet | undefined;
let frame = 0;
const qualityLevels = [1, 0.83, 0.71];
let qualityLevel = 0;
let visibleLetters = -1;
let captionLight = -1;
let roomLight = -1;

function illuminate(time: number) {
  const light = Math.round(smooth(0.18, 2.5, time) *
    (0.91 + (animation.reduced ? 0 : Math.sin(time * 0.61) * 0.058)) * 100);
  if (light !== roomLight) {
    ambient.style.opacity = String(light / 100);
    roomLight = light;
  }
  const reveal = Math.round(smooth(5.98, 6.67, time) * 100);
  if (reveal !== captionLight) {
    title.style.opacity = caption.style.opacity = String(reveal / 100);
    captionLight = reveal;
  }
  const count = Math.round(clamp((time - 6.34) / 1.61) * letters.length);
  if (count !== visibleLetters) {
    typing.textContent = letters.slice(0, count).join('');
    typing.toggleAttribute('data-typing', count > 0 && count < letters.length);
    visibleLetters = count;
  }
}

function paint() {
  const { time, wind, reduced } = animation;
  illuminate(time);
  if (!grid || !burstGrid || !bouquet) return;
  grid.clear();
  burstGrid.clear();
  bouquet.paint(time, wind, reduced);
  particles.paintAir(grid, time, wind, reduced, qualityLevels[qualityLevel]);
  particles.paintBursts(burstGrid, time);
  renderer.paint(grid, burstGrid);
}

function resize() {
  const { width, height } = canvas.getBoundingClientRect();
  if (width < 1 || height < 1) return;
  const next = renderer.resize(width, height, qualityLevels[qualityLevel], grid);
  if (next !== grid) {
    grid = next;
    burstGrid = new Grid(grid.columns, grid.rows);
    bouquet = new Bouquet(grid);
  }
  paint();
}

function schedule() {
  if (!frame && !animation.reduced && !animation.paused && !document.hidden) {
    frame = requestAnimationFrame(tick);
  }
}

function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
  animation.resetTimestamp();
}

function tick(now: number) {
  frame = 0;
  const slow = animation.step(now, qualityLevel === 0 ? 37 : 30);
  if (slow && qualityLevel < qualityLevels.length - 1) {
    qualityLevel++;
    resize();
  } else {
    paint();
  }
  schedule();
}

function replay() {
  stop();
  animation.replay();
  particles.clear();
  paint();
  schedule();
}

const observer = new ResizeObserver(resize);
observer.observe(canvas);
window.addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop();
  else schedule();
});
motionPreference.addEventListener('change', ({ matches }) => {
  animation.reduced = matches;
  replay();
});

if (settings.interactions) {
  const instructions = document.querySelector<HTMLElement>('#instructions')!;
  instructions.textContent = 'Tap a sunflower or the ribbon for sparkles. Double-tap the background or press R to replay. Press Space to pause or resume.';
  canvas.closest('figure')!.setAttribute('aria-describedby', instructions.id);
  canvas.closest('figure')!.setAttribute('aria-keyshortcuts', 'R Space');

  let lastMouseX: number | undefined;
  let pointerStart: { x: number; y: number; id: number } | undefined;
  let lastBackground: { x: number; y: number; time: number } | undefined;

  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || animation.reduced || animation.paused) return;
    const prior = lastMouseX;
    lastMouseX = event.clientX;
    const bounds = canvas.getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    const margin = 42;
    if (prior === undefined || x < bounds.left - margin || x > bounds.right + margin ||
        y < bounds.top - margin || y > bounds.bottom + margin) return;
    animation.stir((x - prior) / bounds.width * 12);
  }, { passive: true });

  window.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || (event.target as Element).closest('.dedication, .masthead')) {
      pointerStart = undefined;
      return;
    }
    pointerStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
  }, { passive: true });

  window.addEventListener('pointercancel', () => {
    pointerStart = undefined;
  }, { passive: true });

  window.addEventListener('pointerup', (event) => {
    if (pointerStart?.id !== event.pointerId) return;
    const { clientX: x, clientY: y } = event;
    const moved = Math.hypot(x - pointerStart.x, y - pointerStart.y);
    pointerStart = undefined;
    if (moved > 11) return;
    const bounds = canvas.getBoundingClientRect();
    const worldX = (x - bounds.left) / bounds.width * WORLD_WIDTH;
    const worldY = (y - bounds.top) / bounds.height * WORLD_HEIGHT;
    const hit = bouquet?.hit(worldX, worldY);
    if (hit) {
      lastBackground = undefined;
      if (!animation.reduced && !animation.paused) particles.burst(worldX, worldY, animation.time, hit);
      return;
    }
    const time = performance.now();
    if (lastBackground && time - lastBackground.time < 380 && Math.hypot(x - lastBackground.x, y - lastBackground.y) < 24) {
      lastBackground = undefined;
      replay();
    } else {
      lastBackground = { x, y, time };
    }
  }, { passive: true });

  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
        (event.target as Element).closest('input, textarea, select, button, a, [contenteditable]')) return;
    if (event.key.toLowerCase() === 'r') replay();
    if ((event.code === 'Space' || event.key === ' ') && !animation.reduced) {
      event.preventDefault();
      animation.paused = !animation.paused;
      if (animation.paused) stop();
      else schedule();
    }
  });
}

resize();
schedule();
