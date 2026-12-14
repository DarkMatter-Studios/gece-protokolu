import {login} from './student.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  ...(process.platform === 'win32' ? { channel: 'chrome' } : {}),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
try {
  for (const [entry, width, height] of [
    ['index.html', 1280, 800],
    ['dist/index.html', 390, 844]
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 600, isMobile: width < 600
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('requestfailed', req => errors.push(req.url()));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.addInitScript(() => {
      const original = AudioNode.prototype.connect;
      window.audioPeaks = [];
      AudioNode.prototype.connect = function (dest, ...args) {
        if (dest === this.context.destination) {
          const meter = this.context.createAnalyser();
          original.call(this, meter);
          const data = new Float32Array(meter.fftSize);
          setInterval(() => {
            meter.getFloatTimeDomainData(data);
            window.audioPeaks.push(Math.max(...data));
          }, 24);
        }
        return original.call(this, dest, ...args);
      };
    });
    await page.goto(new URL('../' + entry, import.meta.url).href);
    assert.equal(await page.locator('.terminal-home').evaluate(e => getComputedStyle(e).display), 'grid');
    assert.ok(await page.evaluate(async () => (await document.fonts.load('700 16px "Kode Mono"')).length));
    assert.deepEqual(errors, []);
    const part = page.locator('#parts button').first();
    await part.click();
    await page.waitForFunction(() => window.audioPeaks.some(a=>a>.01), null, {timeout:5000});
    await part.click();
    await login(page);
    await page.waitForSelector('body[data-screen="game"]', { timeout: 15000 });
    assert.ok(await page.locator('#stage-3d canvas').isVisible());
    assert.ok(await page.locator('#opening').isVisible());
    assert.deepEqual(errors, []);
    const click = async loc => width<600 ? loc.tap() : loc.click();
    await click(page.locator('#skip-intro'));
    assert.ok(await page.locator('#btn-run').isVisible());
    await click(page.locator('#log-close'));
    await click(page.getByText('move(1)', {exact:true}));
    await click(page.locator('#lego-tree > .lego-slot.is-end'));
    assert.equal(await page.locator('#block-count').innerText(), '1 blok');
    await click(page.locator('#btn-home'));
    await page.waitForSelector('#btn-boot-continue');
    await click(page.locator('#btn-boot-continue'));
    assert.equal(await page.locator('#block-count').innerText(), '1 blok');
    assert.deepEqual(errors, []);
    console.log('PASS', entry, width, height);
    await page.close();
  }
} finally {
  await browser.close();
}
