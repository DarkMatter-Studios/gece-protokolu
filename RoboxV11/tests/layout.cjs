const { chromium } = require('playwright-core');
const { pathToFileURL } = require('url');
const { solutions } = require('./engine.cjs');
const path = require('path');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' });
  const p = await b.newPage({ isMobile: true, hasTouch: true });
  try {
    await p.goto(pathToFileURL(path.resolve('index.html')).href);
    await p.evaluate(() => document.fonts.ready);
    await p.evaluate(() => localStorage.setItem('robox_v7_orman', '{"completed":10}'));
    await p.reload();
    const sizes = [
      [568, 320],
      [640, 360],
      [667, 375],
      [740, 360],
      [844, 390],
      [915, 412],
      [1024, 768],
      [1180, 820],
      [1280, 720],
      [1440, 900],
    ];
    let total = 0,
      issues = 0;
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height });
      const errors = await p.evaluate((solutions) => {
        const all = [],
          $ = (s) => document.querySelector(s);
        for (let i = 0; i < 10; i++) {
          $('#level-select').click();
          document.querySelectorAll('.level')[i].click();
          Robox.BlockWorkspace.setProgram(solutions[i]);
          for (const tab of [0, 1, 2]) {
            const btn = $('[data-tab="' + tab + '"]');
            if (!btn && tab !== 0) continue;
            btn?.click();
            for (const sel of [
              '#app-shell',
              '#mission',
              '#block-palette',
              '#controls',
              '#desk .bar',
              '#library .bar',
              '#code-workspace',
            ]) {
              const el = $(sel);
              if (
                el.scrollWidth - el.clientWidth > 2 ||
                (sel !== '#code-workspace' && el.scrollHeight - el.clientHeight > 3)
              )
                all.push([
                  i + 1,
                  tab,
                  sel,
                  el.scrollWidth - el.clientWidth,
                  el.scrollHeight - el.clientHeight,
                ]);
            }
            const box = $('#game-canvas').getBoundingClientRect();
            if (box.x !== 0 || box.width !== innerWidth/2 || box.height !== innerHeight) all.push([i + 1, tab, 'map', box.height]);
          }
        }
        return all;
      }, solutions);
      if (errors.length) console.log(width, height, errors.slice(0, 12));
      issues += errors.length;
      if (width === 568 || width === 844) await p.screenshot({ path: 'tests/small-' + width + '.png' });
      total += 10;
    }
    console.log(total, 'viewport / level combinations,', issues, 'overflow issues');
    assert.equal(issues, 0);
  } finally {
    await b.close();
  }
})();
