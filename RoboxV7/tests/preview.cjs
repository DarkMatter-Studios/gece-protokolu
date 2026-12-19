// Render live gameplay without adding any runtime dependencies.
const { chromium } = require('playwright-core');
const path = require('path'),
  { pathToFileURL } = require('url'),
  fs = require('fs');
const { solutions } = require('./engine.cjs');
const out = 'docs/onizleme/';
(async () => {
  const b = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', headless: true });
  try {
    const p = await b.newPage({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    p.on('pageerror', console.log);
    await p.goto(pathToFileURL(path.resolve('index.html')).href);
    await p.evaluate(() => document.fonts.ready);
    const shot = async (name) => {
      await p.waitForTimeout(350);
      await p.screenshot({ path: out + name + '.png' });
    };
    await shot('orman');
    await p.evaluate(() => localStorage.setItem('robox_v7_orman', JSON.stringify({ completed: 1 })));
    await p.reload();
    await shot('patika');
    await p.evaluate(() => localStorage.setItem('robox_v7_orman', JSON.stringify({ completed: 2 })));
    await p.reload();
    await shot('kilit');
    await p.evaluate(() => localStorage.setItem('robox_v7_orman', JSON.stringify({ completed: 6 })));
    await p.reload();
    await p.evaluate((s) => Robox.BlockWorkspace.setProgram(s), solutions[6]);
    await p.locator('[data-tab="2"]').tap();
    await p.evaluate(() => (document.querySelector('#code-workspace').scrollTop = 73));
    await shot('kosul');
    await p.locator('#btn-fullscreen').tap();
    await shot('buz-koprusu');
    await p.locator('canvas').tap();
    await p.evaluate(() => localStorage.removeItem('robox_v7_orman'));
    await p.reload();
    await p.setViewportSize({ width: 708, height: 326 });
    await p.evaluate((s) => Robox.BlockWorkspace.setProgram(s), solutions[0]);
    await p.locator('#btn-fullscreen').tap();
    await shot('harita');
    const winter = process.argv.includes('--winter');
    if (winter) {
      await p.locator('canvas').tap();
      await p.evaluate(() => localStorage.setItem('robox_v7_orman', '{"completed":4}'));
      await p.reload();
      await p.locator('#btn-fullscreen').tap();
    }
    if (winter || process.argv.includes('--video')) {
      const type = await p.evaluate(() => {
        const src = document.getElementById('game-canvas');
        const target = document.createElement('canvas');
        target.width = 1416;
        target.height = 652;
        const ctx = target.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        function copyFrame() {
          ctx.drawImage(src, 0, 0, target.width, target.height);
          requestAnimationFrame(copyFrame);
        }
        copyFrame();
        const mimeType = MediaRecorder.isTypeSupported('video/mp4;codecs=avc1.42002a')
          ? 'video/mp4;codecs=avc1.42002a'
          : 'video/webm;codecs=vp9';
        const rec = new MediaRecorder(target.captureStream(30), { mimeType, videoBitsPerSecond: 4700000 });
        const chunks = [];
        rec.ondataavailable = (e) => chunks.push(e.data);
        window.video = () =>
          new Promise((resolve) => {
            rec.onstop = () => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result.split(',')[1]);
              reader.readAsDataURL(new Blob(chunks));
            };
            rec.stop();
          });
        rec.start();
        return mimeType;
      });
      console.log(type);
      for (let i = winter ? 4 : 0; i < (winter ? 6 : 2); i++) {
        await p.waitForTimeout(700);
        await p.evaluate((s) => {
          Robox.BlockWorkspace.setProgram(s);
          document.querySelector('#btn-run').click();
        }, solutions[i]);
        await p.waitForFunction((n) => Robox.App.currentLevelIndex === n, i + 1);
      }
      await p.waitForTimeout(600);
      const data = await p.evaluate(() => window.video());
      const file = out + (winter ? 'kis-gecisi.' : 'yolculuk.') + (type.startsWith('video/mp4') ? 'mp4' : 'webm');
      fs.writeFileSync(file, Buffer.from(data, 'base64'));
      await p.goto(pathToFileURL(path.resolve(file)).href);
      await p.waitForFunction(() => document.querySelector('video')?.readyState > 1);
      console.log(
        await p.evaluate(() => {
          const v = document.querySelector('video');
          return [v.videoWidth, v.videoHeight, v.duration];
        })
      );
    }
  } finally {
    await b.close();
  }
})();
