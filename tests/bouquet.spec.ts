import { expect, test, type Page } from '@playwright/test';

const message = 'A little sunshine for you.';

async function openOnClock(page: Page) {
  const now = new Date('2026-01-01T12:00:00Z');
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 500));
  await page.goto('/');
  await page.clock.runFor(48);
}

async function stats(page: Page) {
  return page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const { width, height } = canvas;
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, width, height);
    let marks = 0;
    let gold = 0;
    let green = 0;
    let top = height;
    let bottom = 0;
    let left = width;
    let right = 0;
    for (let index = 0; index < data.length; index += 4) {
      if (data[index + 3] < 32) continue;
      marks++;
      const [r, g, b] = [data[index], data[index + 1], data[index + 2]];
      if (r > 145 && g > 75 && r > b * 1.7) gold++;
      if (g > r * 1.2 && g > b * 1.25) green++;
      if (data[index + 3] < 100) continue;
      const x = (index / 4) % width;
      const y = Math.floor(index / 4 / width);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      left = Math.min(left, x);
      right = Math.max(right, x);
    }
    return { marks, gold, green, width, height, top, bottom, left, right };
  });
}

async function fingerprint(page: Page) {
  return page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
}

async function worldPoint(page: Page, x: number, y: number) {
  const bounds = (await page.locator('canvas').boundingBox())!;
  return { x: bounds.x + bounds.width * x / 118, y: bounds.y + bounds.height * y / 147 };
}

test('opens from black, grows, blooms, types the message, and stays animated', async ({ page }) => {
  await openOnClock(page);
  expect((await stats(page)).marks).toBe(0);
  await page.clock.fastForward(590);
  const appearance = await stats(page);
  expect(appearance.marks).toBeGreaterThan(0);
  await page.clock.fastForward(1910);
  const growth = await stats(page);
  expect(growth.marks).toBeGreaterThan(appearance.marks * 8);
  expect(growth.green).toBeGreaterThan(120);
  await page.clock.fastForward(1900);
  const bloom = await stats(page);
  expect(bloom.gold).toBeGreaterThan(growth.gold + 250);
  await expect(page.locator('.message-typing')).toBeEmpty();
  await page.clock.fastForward(2350);
  const typed = (await page.locator('.message-typing').textContent())!;
  expect(typed.length).toBeGreaterThan(0);
  expect(typed.length).toBeLessThan(message.length);
  expect(message.startsWith(typed)).toBe(true);
  await page.clock.fastForward(1500);
  await expect(page.locator('.message-typing')).toHaveText(message);
  const full = await stats(page);
  expect(full.gold).toBeGreaterThan(bloom.gold);
  const first = await fingerprint(page);
  await page.clock.fastForward(90_000);
  await expect(page.locator('.message-typing')).toHaveText(message);
  expect((await stats(page)).gold).toBeGreaterThan(full.gold * 0.8);
  expect(await fingerprint(page)).not.toBe(first);
});

const viewports = [
  { width: 390, height: 844, scale: 3 },
  { width: 430, height: 932, scale: 2 },
  { width: 768, height: 1024, scale: 2 },
  { width: 1920, height: 1080, scale: 1 },
  { width: 844, height: 390, scale: 2 },
  { width: 2560, height: 1080, scale: 1 },
];

for (const { width, height, scale } of viewports) {
  test('fits the complete bouquet and caption at ' + width + '×' + height, async ({ browser, baseURL }) => {
    const visual = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: scale,
      reducedMotion: 'reduce',
    });
    try {
      const page = await visual.newPage();
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (entry) => { if (entry.type() === 'error') errors.push(entry.text()); });
      page.on('response', (response) => {
        if (!response.ok() && response.status() !== 304) errors.push(response.url());
      });
      await page.goto(baseURL!);
      await expect(page.locator('.message-typing')).toHaveText(message);
      const canvas = (await page.locator('canvas').boundingBox())!;
      const caption = (await page.locator('.dedication').boundingBox())!;
      expect(canvas.x).toBeGreaterThanOrEqual(0);
      expect(canvas.x + canvas.width).toBeLessThanOrEqual(width + 1);
      expect(canvas.y).toBeGreaterThanOrEqual(0);
      expect(caption.y).toBeGreaterThanOrEqual(canvas.y + canvas.height);
      expect(caption.y + caption.height).toBeLessThanOrEqual(height);
      expect(await page.evaluate(() => (
        document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight
      ))).toBe(false);

      const picture = await stats(page);
      expect(picture.width / canvas.width).toBeGreaterThanOrEqual(scale > 1 ? 1.7 : 0.99);
      expect(picture.gold).toBeGreaterThan(400);
      expect(picture.green).toBeGreaterThan(180);
      expect(picture.top).toBeGreaterThan(1);
      expect(picture.left).toBeGreaterThan(1);
      expect(picture.right).toBeLessThan(picture.width - 2);
      expect(picture.bottom).toBeLessThan(picture.height - 2);
      expect(errors).toEqual([]);
    } finally {
      await visual.close();
    }
  });
}

test('fits again after rotating a small viewport with a long dedication', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  const long = 'Wishing you sunshine wherever you go. '.repeat(4).trim();
  await page.goto('/?message=' + encodeURIComponent(long));
  await expect(page.locator('.message-typing')).toHaveText(long);
  const portrait = (await page.locator('canvas').boundingBox())!;
  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(async () => (await page.locator('canvas').boundingBox())!.height).toBeLessThan(portrait.height);
  const caption = (await page.locator('.dedication').boundingBox())!;
  expect(caption.y + caption.height).toBeLessThanOrEqual(390);
  expect((await stats(page)).gold).toBeGreaterThan(130);
});

test('Space pauses and resumes and R replays the introduction', async ({ page }) => {
  await openOnClock(page);
  await page.clock.fastForward(4600);
  await page.keyboard.press('Space');
  const paused = await fingerprint(page);
  await page.clock.fastForward(2900);
  expect(await fingerprint(page)).toBe(paused);
  await expect(page.locator('.message-typing')).toBeEmpty();
  await page.keyboard.press('Space');
  await page.clock.runFor(32);
  await page.clock.fastForward(4000);
  await expect(page.locator('.message-typing')).toHaveText(message);
  await page.keyboard.press('r');
  expect((await stats(page)).marks).toBe(0);
  await expect(page.locator('.message-typing')).toBeEmpty();
});

test('uses static artwork under reduced motion and reacts to preference changes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openOnClock(page);
  const still = await fingerprint(page);
  await expect(page.locator('.message-typing')).toHaveText(message);
  await page.clock.fastForward(12000);
  await page.keyboard.press('r');
  expect(await fingerprint(page)).toBe(still);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('.message-typing')).toBeEmpty();
  await page.clock.runFor(32);
  await page.clock.fastForward(8200);
  await expect(page.locator('.message-typing')).toHaveText(message);
});

test('reduces rendering detail on sustained slow frames without restarting the bouquet', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, deviceScaleFactor: 2, viewport: { width: 430, height: 932 } });
  try {
    const page = await context.newPage();
    await openOnClock(page);
    const original = (await stats(page)).width;
    for (let i = 0; i < 35; i++) await page.clock.fastForward(48);
    const adapted = await stats(page);
    expect(adapted.width).toBeLessThan(original);
    expect(adapted.green).toBeGreaterThan(0);
    await page.clock.fastForward(7000);
    await expect(page.locator('.message-typing')).toHaveText(message);
  } finally {
    await context.close();
  }
});

test('personalization displays literal query text and preserves Unicode', async ({ page }) => {
  const literal = '<img src=x onerror=alert(1)> — ça va 🌻';
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?' + new URLSearchParams({ to: 'Zoë', from: 'Quentin', message: literal }));
  await expect(page.locator('.recipient')).toHaveText('For Zoë');
  await expect(page.locator('.sender')).toHaveText('— Quentin');
  await expect(page.locator('.message-typing')).toHaveText(literal);
  await expect(page.locator('.message-accessible')).toHaveText(literal);
  await expect(page.locator('.dedication img')).toHaveCount(0);
});

test('mouse movement stirs the art and background double-click replays it', async ({ page }) => {
  await page.addInitScript(() => {
    const pending = new Map<number, FrameRequestCallback>();
    let id = 0;
    window.requestAnimationFrame = (callback) => {
      pending.set(++id, callback);
      return id;
    };
    window.cancelAnimationFrame = (frame) => { pending.delete(frame); };
    Object.defineProperty(window, 'advanceBouquetFrame', {
      value: (timestamp: number) => {
        const callbacks = [...pending.values()];
        pending.clear();
        for (const callback of callbacks) callback(timestamp);
      },
    });
  });
  const frame = (timestamp: number) => page.evaluate((time) => {
    (window as Window & { advanceBouquetFrame?: (time: number) => void }).advanceBouquetFrame!(time);
  }, timestamp);

  await page.goto('/');
  await frame(0);
  await frame(8150);
  await frame(8400);
  const stillAir = await fingerprint(page);
  await expect(page.locator('.message-typing')).toHaveText(message);

  // Replay the same timeline in the same page, then add only pointer movement.
  await page.keyboard.press('r');
  await frame(0);
  await frame(8150);
  const mid = await worldPoint(page, 60, 40);
  await page.mouse.move(mid.x - 130, mid.y);
  await page.mouse.move(mid.x + 130, mid.y, { steps: 8 });
  await frame(8400);
  expect(await fingerprint(page)).not.toBe(stillAir);
  await page.mouse.dblclick(12, 12);
  expect((await stats(page)).marks).toBe(0);
  await expect(page.locator('.message-typing')).toBeEmpty();
});

test.describe('touch interactions', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });

  test('flower and ribbon taps emit a burst and double-tapping the background replays', async ({ page, context }) => {
    const control = await context.newPage();
    await Promise.all([openOnClock(page), openOnClock(control)]);
    await Promise.all([page.clock.fastForward(8150), control.clock.fastForward(8150)]);
    const flower = await worldPoint(page, 58.9, 54.4);
    const ribbon = await worldPoint(page, 59.2, 125.7);
    await page.touchscreen.tap(flower.x, flower.y);
    await page.touchscreen.tap(ribbon.x, ribbon.y);
    await Promise.all([page.clock.runFor(240), control.clock.runFor(240)]);
    const brightAround = (scene: Page, x: number, y: number) => scene.locator('canvas').evaluate(
      (canvas: HTMLCanvasElement, [pointX, pointY]) => {
        const w = canvas.width;
        const h = canvas.height;
        const { data } = canvas.getContext('2d')!.getImageData(
          Math.floor(w * (pointX - 13) / 118), Math.floor(h * (pointY - 12) / 147),
          Math.floor(w * 26 / 118), Math.floor(h * 24 / 147),
        );
        let sparks = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] > 45 && data[i] > 175 && data[i + 1] > 110) sparks++;
        }
        return sparks;
      }, [x, y] as const,
    );
    const regions = await Promise.all([
      brightAround(page, 58.9, 54.4), brightAround(control, 58.9, 54.4),
      brightAround(page, 59.2, 125.7), brightAround(control, 59.2, 125.7),
    ]);
    expect(regions[0]).toBeGreaterThan(regions[1] + 5);
    expect(regions[2]).toBeGreaterThan(regions[3] + 5);
    await page.touchscreen.tap(10, 18);
    await page.touchscreen.tap(11, 18);
    await expect(page.locator('.message-typing')).toBeEmpty();
    expect((await stats(page)).marks).toBe(0);
  });
});
