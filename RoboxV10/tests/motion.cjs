const { chromium } = require('playwright-core');
const { pathToFileURL } = require('url');
const path = require('path');
const assert = require('node:assert/strict');
const { solutions } = require('./engine.cjs');

(async () => {
  const browser = await chromium.launch({channel: process.env.CHANNEL || 'chrome'});
  try {
    const page = await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
    await page.goto(pathToFileURL(path.resolve('index.html')).href);
    for (const index of [3, 4, 6]) {
      await page.evaluate(completed => localStorage.setItem('robox_v7_orman', JSON.stringify({completed})), index);
      await page.reload();
      const stats = await page.evaluate(program => new Promise(resolve => {
        Robox.BlockWorkspace.setProgram(program);
        const start = performance.now(), snow = new Set();
        let lastX = -1, idle = 0, frames = 0, stationary = 0, movedAt = start;
        document.querySelector('#btn-run').click();
        function check() {
          const {x, motion, winter} = Robox.Renderer.position();
          snow.add(Math.round(winter*10));
          const now = performance.now();
          if (Robox.App.phase === 'ready') {
            resolve({frames, idle, stationary, snow:[...snow], ms:Math.round(now - start)});
            return;
          }
          if (motion === 'idle') idle++;
          if (x > lastX) movedAt = now;
          else stationary = Math.max(stationary, Math.round(now - movedAt));
          lastX = x;
          frames++;
          requestAnimationFrame(check);
        }
        requestAnimationFrame(check);
      }), solutions[index]);
      console.log('Level', index+1, stats);
      assert(stats.frames > 20 && stats.idle === 0);
      if (index === 4) {
        assert(stats.snow.length > 6 && stats.snow[0] === 0 && stats.snow.at(-1) === 10);
      } else {
        assert(stats.stationary < 120);
        assert.deepEqual(stats.snow, index === 3 ? [0] : [10]);
      }
    }
  } finally { await browser.close(); }
})();
