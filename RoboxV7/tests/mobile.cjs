const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const path = require('path'),
  { pathToFileURL } = require('url');
const { solutions } = require('./engine.cjs');
(async () => {
  const b = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', headless: true });
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text());
  });
  const c = await p.context().newCDPSession(p);
  const tap = (sel) => p.locator(sel).first().tap();
  const program = () => p.evaluate(() => Robox.BlockWorkspace.getProgram());
  const pal = (type) => '#block-palette [data-type="' + type + '"]';
  const tab = (i) => tap('[data-tab="' + i + '"]');
  const add = (type) => tap(pal(type));
  async function drag(from, to) {
    const a = p.locator(from).first(),
      z = p.locator(to).first();
    await a.scrollIntoViewIfNeeded();
    await z.scrollIntoViewIfNeeded();
    const u = await a.boundingBox(),
      v = await z.boundingBox();
    for (let i = 0; i <= 11; i++) {
      const t = i / 11;
      const touchPoints = [
        {
          x: (u.x + u.width * 0.5) * (1 - t) + (v.x + v.width * 0.5) * t,
          y: (u.y + u.height * 0.5) * (1 - t) + (v.y + v.height * 0.5) * t,
        },
      ];
      await c.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints });
    }
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(320);
  }
  const phase = (name) => p.waitForFunction((s) => Robox.App.phase === s, name);
  const level = (n) => p.waitForFunction((i) => Robox.App.currentLevelIndex === i, n - 1);
  const screenshot = (name) => p.screenshot({ path: 'tests/' + name + '.png' });
  const set = (ast) => p.evaluate((a) => Robox.BlockWorkspace.setProgram(a), ast);
  const loc = () => p.evaluate(() => Robox.Renderer.position());
  try {
    await p.goto(pathToFileURL(path.resolve('index.html')).href);
    await p.evaluate(() => document.fonts.ready);
    assert(await p.evaluate(() => document.fonts.check('700 14px "Kode Mono"', 'Çalıştır İleri git Isı')));
    await tap('#level-select');
    assert.equal(await p.locator('.level:disabled').count(), 9);
    await tap('#close');
    await tap('#btn-hint');
    await tap('#close');
    await tap('#btn-fullscreen');
    await p.waitForFunction(() => !!document.fullscreenElement);
    for (const sel of ['#hud','#mission','#code-panel','#code-workspace','#block-palette','#btn-run']) {
      assert(await p.locator(sel).isVisible(),sel);
    }
    await p.locator('#exit-fullscreen').waitFor();
    await screenshot('fullscreen');
    await p.locator('canvas').dblclick();
    await tap('canvas');
    assert(await p.locator('#code-panel').isVisible());
    await drag(pal('move_forward'), '.drop-zone.empty');
    assert.equal((await program()).length, 2);
    await add('jump_over');
    await add('collect');
    console.log(
      'Drag and tap',
      (await program()).map((n) => n.type)
    );
    await tap('#btn-editor');
    await drag('.node [data-type="collect"]', '.drop-zone[data-index="2"]');
    assert.equal((await program())[2].type, 'collect');
    await tap('#btn-undo');
    await tap('#btn-undo');
    await tap('#btn-undo');
    await add('collect');
    await add('move_forward');
    await add('jump_over');
    assert.deepEqual(
      (await program()).map((n) => n.type),
      solutions[0].map((n) => n.type)
    );
    await tap('#btn-step');
    await phase('paused');
    assert.equal((await loc()).x, 1);
    await tap('#btn-run');
    await p.waitForTimeout(190);
    await tap('#btn-run');
    await phase('ready');
    await p.waitForTimeout(500);
    assert.equal((await loc()).x, 0);
    await tap('#btn-run');
    await phase('travel');
    let last = await loc(),
      moves = 0;
    while (await p.evaluate(() => Robox.App.phase === 'travel')) {
      const now = await loc();
      assert(now.x >= last.x && now.cam >= last.cam, 'backwards transition');
      if (now.x > last.x) moves++;
      last = now;
      await p.waitForTimeout(90);
    }
    assert(moves > 5);
    await level(2);
    assert(await p.evaluate(() => !!document.fullscreenElement));
    await tap('#exit-fullscreen');
    await p.waitForFunction(() => !document.fullscreenElement);
    await p.locator('canvas').dblclick();
    assert(!(await p.locator('#code-panel').isVisible()));
    await tap('canvas');
    assert(await p.locator('#code-panel').isVisible());
    console.log('Fullscreen edit, run, exit and separate map view OK');
    console.log('Transition', last);
    await drag(pal('jump_over'), '.body .empty');
    assert.equal((await program())[1].body[0].type, 'jump_over');
    await add('move_forward');
    await tap('#btn-run');
    await p.waitForFunction(() => Robox.App.currentLevelIndex === 2, undefined, { timeout: 8000 });
    await p.reload();
    await level(3);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.locator('#rotate').waitFor();
    await p.setViewportSize({ width: 844, height: 390 });
    await p.locator('#rotate').waitFor({ state: 'hidden' });
    console.log('Nested action, save, rotation OK');
    // Unlock only in this isolated browser context to exercise the advanced editor.
    await p.evaluate(() => localStorage.setItem('robox_v7_orman', JSON.stringify({ completed: 6 })));
    await p.reload();
    await level(7);
    await tap('#btn-editor');
    await tab(1);
    await add('if');
    for (const [v, k] of [
      ['Isı', 'left'],
      ['<', 'op'],
      ['3', 'right'],
    ]) {
      await drag('[data-value="' + v + '"]', '[data-slot="' + k + '"]');
    }
    assert.deepEqual((await program())[0].body[0].condition, solutions[6][0].body[0].condition);
    await add('jump_over');
    await tab(1);
    await add('else');
    await tab(0);
    await add('move_forward');
    await screenshot('expression');
    assert.equal(
      await p.evaluate(() => Robox.GameEngine.validate(Robox.BlockWorkspace.getProgram())),
      undefined
    );
    await tap('#btn-step');
    await phase('paused');
    await tap('#btn-step');
    await phase('paused');
    assert.match(await p.locator('#toast').innerText(), /Yanlış/);
    await tap('#btn-run');
    await p.waitForFunction(() => Robox.App.currentLevelIndex === 7, undefined, { timeout: 13000 });
    console.log('Condition drag, else, step and run OK');
    p.setDefaultTimeout(10000);
    for (let i = 0; i < 10; i++) {
      if (i === 0) {
        await tap('#level-select');
        await tap('.level');
      }
      await level(i + 1);
      await set(solutions[i]);
      if ([3, 4, 8, 9].includes(i)) await screenshot('stage' + (i + 1));
      await tap('#btn-run');
      if (i < 9) await level(i + 2);
      else await phase('finished');
    }
    assert.match(await p.locator('#sheet-title').innerText(), /10 \/ 10/);
    assert.deepEqual(errors, []);
    console.log('All ten browser runs OK');
  } catch (e) {
    await screenshot('error');
    console.error(errors, await program());
    throw e;
  } finally {
    await b.close();
  }
})();



