import { chromium, webkit } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ logLevel: 'warn', server: { host: '127.0.0.1', port: 0 } });
await server.listen();
const address = server.httpServer?.address();
if (!address || typeof address === 'string') throw new Error('Vite did not expose a TCP port');
const url = 'http://127.0.0.1:' + address.port + '/';

const sizes = [
  { name: 'phone-large', width: 430, height: 932, dpr: 2, mobile: true },
  { name: 'tablet', width: 768, height: 1024, dpr: 2, mobile: true },
  { name: 'desktop', width: 1920, height: 1080, dpr: 1, mobile: false },
  { name: 'landscape', width: 844, height: 390, dpr: 2, mobile: true },
  { name: 'ultrawide', width: 2560, height: 1080, dpr: 1, mobile: false },
];

const browsers = [];
try {
  const chrome = await chromium.launch();
  browsers.push(chrome);
  const safari = await webkit.launch();
  browsers.push(safari);
  const phone = await chrome.newPage({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  });
  const now = new Date('2026-01-01T12:00:00Z');
  await phone.clock.install({ time: now });
  await phone.clock.pauseAt(new Date(now.getTime() + 500));
  await phone.goto(url);
  await phone.clock.runFor(48);
  for (const [advance, name] of [
    [0, 'black'], [670, 'appearance'], [1880, 'stems'], [2200, 'bloom'],
    [3500, 'complete'], [4800, 'idle'],
  ]) {
    if (advance) await phone.clock.fastForward(advance);
    await phone.screenshot({ path: 'artifacts/phone-' + name + '.png', scale: 'css' });
  }
  await phone.close();

  for (const { name, width, height, dpr, mobile } of sizes) {
    const engine = mobile ? safari : chrome;
    const page = await engine.newPage({
      viewport: { width, height }, deviceScaleFactor: dpr,
      isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce',
    });
    await page.goto(url);
    await page.locator('.message-typing').waitFor();
    await page.screenshot({ path: 'artifacts/' + name + '.png', scale: 'css' });
    if (name === 'desktop') {
      await page.screenshot({
        path: 'docs/bouquet.png',
        clip: { x: (width - 900) / 2, y: 20, width: 900, height: height - 40 },
      });
    }
    await page.close();
  }
} finally {
  await Promise.allSettled(browsers.map((browser) => browser.close()));
  await server.close();
}
console.log('Screenshots saved to artifacts/ and docs/bouquet.png.');
