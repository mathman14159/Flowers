import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { build } from 'vite';

test('serves the static production build from a repository subdirectory', async ({ page }, info) => {
  const folder = info.outputPath('site');
  await build({
    logLevel: 'silent',
    build: { outDir: folder },
  });
  const prefix = '/sunflower-bouquet/';
  const types: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
  };
  const server = createServer(async (request, response) => {
    const pathname = new URL(request.url ?? '/', 'http://127.0.0.1').pathname;
    const file = pathname.slice(prefix.length) || 'index.html';
    if (!pathname.startsWith(prefix) ||
        !/^(?:index\.html|favicon\.svg|assets\/[\w.-]+\.(?:js|css))$/.test(file)) {
      response.writeHead(404).end();
      return;
    }
    try {
      const body = await readFile(resolve(folder, file));
      response.writeHead(200, { 'Content-Type': types[extname(file)] }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  try {
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Static test server has no TCP address');
    const root = 'http://127.0.0.1:' + address.port + prefix;
    const requests: string[] = [];
    const errors: string[] = [];
    page.on('request', (request) => requests.push(request.url()));
    page.on('requestfailed', (request) => errors.push(request.url()));
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (entry) => { if (entry.type() === 'error') errors.push(entry.text()); });
    await page.addInitScript(() => {
      const glyphs = new Set<string>();
      Object.defineProperty(window, 'capturedGlyphs', { value: glyphs });
      const fillText = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (text: string, x: number, y: number, width?: number) {
        if (width === undefined) fillText.call(this, text, x, y);
        else fillText.call(this, text, x, y, width);
        glyphs.add(text);
      };
    });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(root + '?to=Someone');
    await expect(page.locator('.message-typing')).toHaveText('A little sunshine for you.');
    await expect(page.locator('.recipient')).toHaveText('For Someone');
    const characters = await page.evaluate(() => Array.from(
      (window as Window & { capturedGlyphs?: Set<string> }).capturedGlyphs ?? [],
    ));
    expect(characters.length).toBeGreaterThan(17);
    expect(characters.every((character) => /^[\x20-\x7e]$/.test(character))).toBe(true);
    expect(requests.every((url) => url.startsWith(root))).toBe(true);
    expect(requests.some((url) => url.includes('/assets/') && url.endsWith('.js'))).toBe(true);
    expect(requests.some((url) => url.includes('/assets/') && url.endsWith('.css'))).toBe(true);
    expect((await page.request.get(root + 'favicon.svg')).ok()).toBe(true);
    await expect(page.locator('canvas')).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await new Promise<void>((done) => {
      server.close(() => done());
      server.closeAllConnections();
    });
  }
});
