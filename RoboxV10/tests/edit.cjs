const { chromium } = require('playwright-core');
const { pathToFileURL } = require('url');
const { solutions } = require('./engine.cjs');
const path = require('path');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' });
  const p = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 667, height: 375 } });
  p.setDefaultTimeout(3000);
  const tap = (sel) => p.locator(sel).first().tap();
  const choose = (type) => tap('#block-palette [data-type="' + type + '"]');
  const tab = (n) => tap('[data-tab="' + n + '"]');
  const program = () => p.evaluate(() => Robox.BlockWorkspace.getProgram());
  const compare = async (t, a, b, c) => {
    await tab(1);
    await choose(t);
    for (const val of [a, b, c]) await tap('[data-value="' + val + '"]');
  };
  try {
    await p.goto(pathToFileURL(path.resolve('index.html')).href);
    await p.evaluate(() => localStorage.setItem('robox_v7_orman', '{"completed":9}'));
    await p.reload();
    await choose('move_forward');
    await choose('collect');
    await tab(1);
    await choose('repeat');
    for (let j = 0; j < 3; j++) await tap('[data-delta="1"]');
    await compare('if', 'Isı', '>', '7');
    await choose('cool');
    await compare('else_if', 'Isı', '<', '3');
    await choose('warm');
    await tab(1);
    await choose('else');
    await tab(0);
    await choose('move_forward');
    await compare('if', 'Çanta', '>', '0');
    await choose('open_door');
    await choose('move_forward');
    await choose('move_forward');
    const clean = JSON.parse(JSON.stringify(await program(), (k, v) => (k === 'id' ? undefined : v)));
    assert.deepEqual(clean, solutions[9]);
    console.log('Final puzzle fully assembled by touch');
    await tap('#btn-clear-code');
    assert.equal((await program()).length, 0);
    await tap('#btn-undo');
    assert.equal((await program()).length, solutions[9].length);
    await tap('#btn-run');
    await p.waitForTimeout(200);
    await tap('#btn-reset');
    await p.waitForTimeout(800);
    assert.equal(
      await p.evaluate(() => Robox.Renderer.position().x),
      await p.evaluate(() => Robox.LEVELS.slice(0, -1).reduce((n, l) => n + l.path.length + 4, 0))
    );
    assert.equal(await p.evaluate(() => Robox.App.phase), 'ready');
    console.log('Clear / undo and reset OK');
  } catch (e) {
    await p.screenshot({ path: 'tests/edit-error.png' });
    throw e;
  } finally {
    await browser.close();
  }
})();
