import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ARTIFACTS_DIR = path.join(ROOT, 'audit-artifacts');

const VIEWPORTS = [
  { name: 'mobile-portrait', width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: 'mobile-landscape', width: 844, height: 390, isMobile: true, hasTouch: true },
  { name: 'desktop', width: 1280, height: 800, isMobile: false, hasTouch: false }
];

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Preview server did not respond at ${url} within ${timeoutMs}ms`);
}

function killProcessTree(proc) {
  if (!proc || proc.killed) return;
  try {
    if (process.platform === 'win32') {
      execSync(`taskkill /pid ${proc.pid} /t /f`, { stdio: 'ignore' });
    } else {
      proc.kill('SIGTERM');
    }
  } catch {
    // already exited
  }
}

async function sampleScreenshotRegion(page, screenshotBuffer, region) {
  const dataUrl = `data:image/png;base64,${screenshotBuffer.toString('base64')}`;
  return page.evaluate(
    async ({ src, rect }) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);

      const x0 = Math.max(0, Math.floor(rect.x));
      const y0 = Math.max(0, Math.floor(rect.y));
      const w = Math.max(10, Math.min(img.width - x0, Math.floor(rect.w)));
      const h = Math.max(10, Math.min(img.height - y0, Math.floor(rect.h)));

      const cols = 14;
      const rows = 14;
      const colors = new Set();
      let sumLum = 0;
      let sumLumSq = 0;
      let count = 0;
      for (let r = 1; r < rows; r++) {
        for (let col = 1; col < cols; col++) {
          const px = x0 + Math.floor((col / cols) * w);
          const py = y0 + Math.floor((r / rows) * h);
          const d = ctx.getImageData(px, py, 1, 1).data;
          colors.add(`${d[0] >> 3},${d[1] >> 3},${d[2] >> 3}`);
          const lum = 0.299 * d[0] + 0.587 * d[1] + 0.114 * d[2];
          sumLum += lum;
          sumLumSq += lum * lum;
          count++;
        }
      }
      const mean = sumLum / Math.max(1, count);
      const stdDev = Math.sqrt(Math.max(0, sumLumSq / Math.max(1, count) - mean * mean));
      return {
        distinctBuckets: colors.size,
        meanLuminance: Number(mean.toFixed(2)),
        stdDevLuminance: Number(stdDev.toFixed(2))
      };
    },
    { src: dataUrl, rect: region }
  );
}

async function checkWebglFrame(page, screenshotBuffer, label, region = null) {
  const canvasInfo = await page.evaluate(() => {
    const c = document.querySelector('#stage-3d canvas');
    if (!c) return { exists: false, width: 0, height: 0 };
    const r = c.getBoundingClientRect();
    return {
      exists: true,
      width: Math.round(r.width),
      height: Math.round(r.height),
      bufferW: c.width,
      bufferH: c.height
    };
  });

  if (!canvasInfo.exists || canvasInfo.width <= 0 || canvasInfo.height <= 0) {
    return { pass: false, label, canvasInfo, reason: 'WebGL canvas missing or zero-sized' };
  }

  const targetRegion = region || { x: 0, y: 0, w: canvasInfo.width, h: canvasInfo.height };
  const pixelStats = await sampleScreenshotRegion(page, screenshotBuffer, targetRegion);
  const pass = pixelStats.distinctBuckets >= 5 && pixelStats.stdDevLuminance >= 4;
  return {
    pass,
    label,
    canvasInfo,
    pixelStats,
    reason: pass ? null : 'Rendered region appears blank or single solid color'
  };
}

async function checkLayoutAndIntegrity(page, vp, stateName, selectorsToCheck) {
  return page.evaluate(
    ({ selectors, isMobile, stateName: st }) => {
      const scrollWidth = document.documentElement.scrollWidth;
      const innerWidth = window.innerWidth;
      const innerHeight = window.innerHeight;
      const overflowPx = Math.max(0, scrollWidth - innerWidth);

      const isVisible = (el) => {
        if (!el) return false;
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) < 0.05) {
          return false;
        }
        const r = el.getBoundingClientRect();
        return r.width > 1 && r.height > 1;
      };

      const rects = [];
      for (const sel of selectors) {
        document.querySelectorAll(sel).forEach((el, i) => {
          if (!isVisible(el)) return;
          const r = el.getBoundingClientRect();
          rects.push({
            id: el.id ? `#${el.id}` : `${sel}[${i}]`,
            el,
            rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
          });
        });
      }

      const overlaps = [];
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          const a = rects[i];
          const b = rects[j];
          if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
          const ox = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
          const oy = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
          if (ox > 4 && oy > 4) {
            overlaps.push({ a: a.id, b: b.id, overlapX: Math.round(ox), overlapY: Math.round(oy) });
          }
        }
      }

      // Check Scratch Split: Toolbox (left) & Program Canvas (right) sit cleanly side-by-side without overlap
      let scratchSplitPass = true;
      const toolbox = document.querySelector('.scratch-toolbox');
      const workspace = document.getElementById('lego-workspace');
      if (toolbox && workspace && isVisible(toolbox) && isVisible(workspace)) {
        const tbR = toolbox.getBoundingClientRect();
        const wsR = workspace.getBoundingClientRect();
        scratchSplitPass = tbR.right <= wsR.left + 2 && tbR.width > 60 && wsR.width > 80;
      }

      // Check ZERO hidden categories / zero overflow in active category bar
      const clippedCats = [];
      const activeCatContainer = Array.from(document.querySelectorAll('.cat-tabs')).find((el) => isVisible(el));
      if (activeCatContainer) {
        const cr = activeCatContainer.getBoundingClientRect();
        if (activeCatContainer.scrollWidth > activeCatContainer.clientWidth + 2) {
          clippedCats.push({ reason: 'horizontal-overflow', scrollW: activeCatContainer.scrollWidth, clientW: activeCatContainer.clientWidth });
        }
        if (activeCatContainer.scrollHeight > activeCatContainer.clientHeight + 2) {
          clippedCats.push({ reason: 'vertical-overflow', scrollH: activeCatContainer.scrollHeight, clientH: activeCatContainer.clientHeight });
        }
        activeCatContainer.querySelectorAll('.cat-tab').forEach((tab) => {
          const tr = tab.getBoundingClientRect();
          if (tr.left < cr.left - 2 || tr.right > cr.right + 2 || tr.top < cr.top - 2 || tr.bottom > cr.bottom + 2) {
            clippedCats.push({ label: tab.textContent.trim(), tr: Math.round(tr.right), cr: Math.round(cr.right) });
          }
        });
      }

      // Check Lego studs on visible palette & workspace bricks are NOT clipped by container top/left/right
      const clippedStuds = [];
      const pal = document.getElementById('lego-palette');
      if (pal && isVisible(pal)) {
        const pr = pal.getBoundingClientRect();
        const firstChip = pal.querySelector('.lego-chip.has-studs');
        if (firstChip && isVisible(firstChip)) {
          const stud = firstChip.querySelector('.lego-studs');
          if (stud) {
            const sr = stud.getBoundingClientRect();
            if (sr.top < pr.top - 1 || sr.left < pr.left - 1 || sr.right > pr.right + 1) {
              clippedStuds.push({
                where: 'palette',
                studTop: Math.round(sr.top),
                containerTop: Math.round(pr.top)
              });
            }
          }
        }
      }
      if (workspace && isVisible(workspace)) {
        const wr = workspace.getBoundingClientRect();
        const firstNodeStud = workspace.querySelector('.lego-node > .lego-head .lego-studs');
        if (firstNodeStud && isVisible(firstNodeStud)) {
          const sr = firstNodeStud.getBoundingClientRect();
          if (sr.top < wr.top - 1 || sr.left < wr.left - 1) {
            clippedStuds.push({
              where: 'workspace',
              studTop: Math.round(sr.top),
              containerTop: Math.round(wr.top)
            });
          }
        }
      }

      // Zero raw OS emojis in HUD / menu / modal buttons
      const emojiRe = /\p{Extended_Pictographic}/u;
      const emojiHits = [];
      document.querySelectorAll('button, .chapter-pill, .term-label, .lcd-title, .lcd-subtitle').forEach((el) => {
        if (!isVisible(el)) return;
        const txt = el.textContent || '';
        if (emojiRe.test(txt)) {
          emojiHits.push({ id: el.id || el.className, text: txt.trim().slice(0, 32) });
        }
      });

      // Touch target audit on mobile
      const smallTargets = [];
      if (isMobile) {
        const primarySelectors = [
          '.terminal-device .term-btn',
          '.sheet-transport .lego-btn',
          '.lego-palette .lego-chip',
          '.assistant-actions .lego-btn',
          '.modal-actions .lego-btn'
        ];
        for (const sel of primarySelectors) {
          document.querySelectorAll(sel).forEach((el) => {
            if (!isVisible(el)) return;
            const r = el.getBoundingClientRect();
            if (r.height < 34) {
              smallTargets.push({
                id: el.id || el.textContent.trim().slice(0, 24),
                height: Math.round(r.height),
                width: Math.round(r.width)
              });
            }
          });
        }
      }

      // Check V2 terminal shell fits cleanly in viewport when on boot/loading
      let terminalFits = true;
      const termDev = document.querySelector('.terminal-device');
      if (termDev && isVisible(termDev) && !document.getElementById('terminal-home')?.classList.contains('is-portal-zoom')) {
        const tr = termDev.getBoundingClientRect();
        terminalFits = tr.left >= -2 && tr.top >= -2 && tr.right <= innerWidth + 2 && tr.bottom <= innerHeight + 2;
      }

      return {
        state: st,
        innerWidth,
        scrollWidth,
        overflowPass: scrollWidth <= innerWidth + 1,
        overflowPx,
        overlaps,
        collisionPass: overlaps.length === 0,
        scratchSplitPass,
        clippedCats,
        categoryPass: clippedCats.length === 0,
        clippedStuds,
        studClipPass: clippedStuds.length === 0,
        emojiHits,
        noEmojiPass: emojiHits.length === 0,
        smallTargets,
        touchTargetPass: smallTargets.length === 0,
        terminalFits
      };
    },
    { selectors: selectorsToCheck, isMobile: vp.isMobile, stateName }
  );
}

async function auditViewport(browser, baseUrl, vp) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    isMobile: vp.isMobile,
    hasTouch: vp.hasTouch,
    deviceScaleFactor: 1
  });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message || String(err));
  });
  page.on('response', (res) => {
    if (res.status() >= 400) {
      failedRequests.push({ url: res.url(), status: res.status() });
    }
  });

  const checks = {
    webgl: [],
    layout: [],
    e2e: {}
  };

  try {
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(450);

    // 1. V2 TERMINAL BOOT SCREEN + DESKTOP WIDTH & 3D POINTER TILT
    const bootState = await page.evaluate(() => {
      const cont = document.getElementById('btn-boot-continue');
      const radar = document.getElementById('term-radar');
      const dev = document.getElementById('terminal-device');
      const rRect = radar.getBoundingClientRect();
      const dRect = dev.getBoundingClientRect();
      return {
        screen: document.body.dataset.screen,
        continueHidden: cont.hidden && getComputedStyle(cont).display === 'none',
        radarSized: rRect.width > 60 && rRect.height > 60,
        noFloatingLoader: document.querySelector('.boot-loader') === null,
        terminalWidth: Math.round(dRect.width)
      };
    });
    checks.e2e.bootLoaded =
      bootState.screen === 'boot' && bootState.continueHidden && bootState.radarSized && bootState.noFloatingLoader;
    checks.e2e.desktopTerminalScale = vp.name === 'desktop' ? bootState.terminalWidth >= 340 : true;

    if (vp.name === 'desktop') {
      await page.mouse.move(vp.width * 0.85, vp.height * 0.18);
      await page.waitForTimeout(260);
      const tiltCheck = await page.evaluate(() => {
        const dev = document.getElementById('terminal-device');
        const tx = parseFloat(dev.style.getPropertyValue('--tilt-x') || '0');
        const ty = parseFloat(dev.style.getPropertyValue('--tilt-y') || '0');
        return { tx, ty, tilted: Math.abs(tx) > 1.5 && Math.abs(ty) > 1.5 };
      });
      checks.e2e.desktop3dTilt = tiltCheck.tilted;
    } else {
      checks.e2e.desktop3dTilt = true;
    }

    await page.screenshot({ path: path.join(ARTIFACTS_DIR, `${vp.name}-boot.png`) });
    checks.layout.push(
      await checkLayoutAndIntegrity(page, vp, 'boot', [
        '#btn-boot-continue',
        '#btn-boot-new',
        '#btn-boot-chapters',
        '#btn-boot-settings'
      ])
    );

    // 2. CLICK YENİ OYUN -> IN-SCREEN LOADING -> PORTAL ZOOM -> GAMEPLAY
    await page.click('#btn-boot-new');
    await page.waitForTimeout(260);
    const loadingState = await page.evaluate(() => {
      const bootEl = document.getElementById('term-boot');
      const loadEl = document.getElementById('term-loading');
      return {
        screen: document.body.dataset.screen,
        inScreenLoading: bootEl.hidden && !loadEl.hidden
      };
    });
    checks.e2e.loadingInScreen = loadingState.screen === 'loading' && loadingState.inScreenLoading;
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, `${vp.name}-loading.png`) });

    await page.waitForFunction(() => document.body.dataset.screen === 'game', null, { timeout: 6500 });
    await page.waitForTimeout(500);

    // 3. GAMEPLAY STATE (Nature Diorama + WALL-E Robox + Scratch Split)
    checks.e2e.enteredGameplay = (await page.evaluate(() => document.body.dataset.screen)) === 'game';
    const gameplayPng = await page.screenshot({ path: path.join(ARTIFACTS_DIR, `${vp.name}-gameplay.png`) });
    checks.webgl.push(await checkWebglFrame(page, gameplayPng, 'gameplay'));
    checks.layout.push(
      await checkLayoutAndIntegrity(page, vp, 'gameplay', ['#assistant-fab', '.hud-top-right', '#coding-sheet'])
    );

    // 4. STRICT SINGLE-OVERLAY RULE (Assistant -> Settings -> Chapters -> Escape)
    await page.click('#assistant-fab');
    await page.waitForTimeout(220);
    const assistantOpened = await page.evaluate(() => !document.getElementById('assistant-popover').hidden);
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, `${vp.name}-assistant.png`) });
    checks.layout.push(await checkLayoutAndIntegrity(page, vp, 'assistant', ['#assistant-popover', '.hud-top-right']));

    await page.click('#btn-settings');
    await page.waitForTimeout(200);
    const singleOverlaySettings = await page.evaluate(() => {
      const popHidden = document.getElementById('assistant-popover').hidden;
      const dlg = document.getElementById('v3-modal');
      return popHidden && dlg.open && dlg.dataset.modalId === 'settings';
    });

    await page.click('#m-open-chapters');
    await page.waitForTimeout(180);
    const singleOverlayChapters = await page.evaluate(() => {
      const popHidden = document.getElementById('assistant-popover').hidden;
      const dlg = document.getElementById('v3-modal');
      return popHidden && dlg.open && dlg.dataset.modalId === 'chapters';
    });

    await page.keyboard.press('Escape');
    await page.waitForTimeout(160);
    const overlayClosedEsc = await page.evaluate(() => !document.getElementById('v3-modal').open);
    checks.e2e.singleOverlayRule = assistantOpened && singleOverlaySettings && singleOverlayChapters && overlayClosedEsc;

    // 5. EXPAND CODING PANEL -> VERIFY UNOBSTRUCTED DIORAMA STILL VISIBLE
    await page.click('#sheet-handle');
    await page.waitForTimeout(420);
    const expandedInfo = await page.evaluate(() => {
      const sheet = document.getElementById('coding-sheet');
      const sr = sheet.getBoundingClientRect();
      return {
        state: sheet.dataset.state,
        layout: sheet.dataset.layout,
        sheetW: sr.width,
        sheetH: sr.height
      };
    });
    checks.e2e.sheetExpanded = expandedInfo.state === 'expanded';
    const expandedPng = await page.screenshot({ path: path.join(ARTIFACTS_DIR, `${vp.name}-expanded.png`) });

    const visibleDioramaRegion =
      expandedInfo.layout === 'bottom'
        ? { x: 20, y: 66, w: vp.width - 40, h: Math.max(40, vp.height - expandedInfo.sheetH - 70) }
        : { x: 16, y: 60, w: Math.max(80, vp.width - expandedInfo.sheetW - 24), h: vp.height - 76 };
    checks.webgl.push(await checkWebglFrame(page, expandedPng, 'expanded-visible-diorama', visibleDioramaRegion));
    checks.layout.push(
      await checkLayoutAndIntegrity(page, vp, 'expanded', ['#assistant-fab', '.hud-top-right', '#coding-sheet'])
    );

    // 6. MULTI-BLOCK INTERLOCKING LEGO ASSEMBLY (for C-frame + nested x += 1 + stacked x += 1)
    const catSel = expandedInfo.layout === 'bottom' ? '#cat-tabs-portrait' : '#cat-tabs';
    await page.locator(`${catSel} .cat-tab[data-cat="Kontrol"]`).click();
    await page.waitForTimeout(120);
    await page.locator('#lego-palette .lego-chip[data-key=\'"for"\']').click();
    await page.waitForTimeout(90);
    await page.locator('#lego-tree > .lego-slot.is-end').click();
    await page.waitForTimeout(120);

    // Switch back to Hareket, nest x += 1 inside the for loop, and stack another x += 1 below
    await page.locator(`${catSel} .cat-tab[data-cat="Hareket"]`).click();
    await page.waitForTimeout(120);
    await page.locator('#lego-palette .lego-chip[data-key=\'"x"\']').click();
    await page.waitForTimeout(90);
    await page.locator('#lego-tree .lego-cbody .lego-slot.is-end').click();
    await page.waitForTimeout(120);

    await page.locator('#lego-palette .lego-chip[data-key=\'"x"\']').click();
    await page.waitForTimeout(90);
    await page.locator('#lego-tree > .lego-slot.is-end').click();
    await page.waitForTimeout(160);

    const afterCount = await page.textContent('#block-count');
    const nestedCount = await page.locator('#lego-tree .lego-cbody .lego-node').count();
    checks.e2e.multiBlockNested = afterCount?.trim() === '3 blok' && nestedCount === 1;

    await page.screenshot({ path: path.join(ARTIFACTS_DIR, `${vp.name}-nested-bricks.png`) });
    checks.layout.push(
      await checkLayoutAndIntegrity(page, vp, 'nested-bricks', ['#assistant-fab', '.hud-top-right', '#coding-sheet'])
    );

    // Run assembled program -> verify mid-run & post-run state
    await page.click('#btn-run');
    await page.waitForTimeout(240);
    const stateDuringRun = await page.evaluate(() => document.getElementById('coding-sheet').dataset.state);
    checks.e2e.runCollapsedOnMobile = vp.isMobile ? stateDuringRun === 'collapsed' : true;

    await page.waitForFunction(() => !document.getElementById('btn-run').disabled, null, { timeout: 15000 });
    await page.waitForTimeout(280);
    checks.e2e.runCompleted = true;

    // 7. RETURN TO MAIN MENU (Reverse zoom-out, WebGL pauses cleanly, Devam et appears)
    await page.click('#btn-home');
    await page.waitForFunction(() => document.body.dataset.screen === 'boot', null, { timeout: 3000 });
    await page.waitForTimeout(520);

    const backState = await page.evaluate(() => {
      const cont = document.getElementById('btn-boot-continue');
      return !cont.hidden && getComputedStyle(cont).display !== 'none';
    });
    checks.e2e.returnedToMenu = backState;
    await page.screenshot({ path: path.join(ARTIFACTS_DIR, `${vp.name}-back-to-menu.png`) });
    checks.layout.push(
      await checkLayoutAndIntegrity(page, vp, 'back-to-menu', [
        '#btn-boot-continue',
        '#btn-boot-new',
        '#btn-boot-chapters',
        '#btn-boot-settings'
      ])
    );
  } finally {
    await context.close();
  }

  const runtimePass = consoleErrors.length === 0 && pageErrors.length === 0 && failedRequests.length === 0;
  const webglPass = checks.webgl.every((c) => c.pass);
  const layoutPass = checks.layout.every(
    (c) =>
      c.overflowPass &&
      c.collisionPass &&
      c.scratchSplitPass &&
      c.categoryPass &&
      c.studClipPass &&
      c.noEmojiPass &&
      c.touchTargetPass &&
      c.terminalFits
  );
  const e2ePass = Object.values(checks.e2e).every(Boolean);

  return {
    viewport: vp.name,
    size: `${vp.width}x${vp.height}`,
    pass: runtimePass && webglPass && layoutPass && e2ePass,
    runtime: {
      pass: runtimePass,
      consoleErrors,
      pageErrors,
      failedRequests
    },
    webgl: {
      pass: webglPass,
      checks: checks.webgl
    },
    layout: {
      pass: layoutPass,
      checks: checks.layout
    },
    e2e: {
      pass: e2ePass,
      steps: checks.e2e
    }
  };
}

async function main() {
  fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });

  console.log('1) Building roboxv3...');
  execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });

  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}/`;
  console.log(`2) Starting Vite preview on ${baseUrl}...`);

  const serverProc = spawn(
    process.platform === 'win32' ? 'cmd.exe' : 'npx',
    process.platform === 'win32'
      ? ['/c', 'npx', 'vite', 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1']
      : ['vite', 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1'],
    { cwd: ROOT, stdio: 'ignore' }
  );

  let browser;
  try {
    await waitForServer(baseUrl);
    console.log('3) Launching headless Chromium with software WebGL...');
    browser = await chromium.launch({
      headless: true,
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-webgl',
        '--ignore-gpu-blocklist'
      ]
    });

    const results = [];
    for (const vp of VIEWPORTS) {
      console.log(`   Auditing ${vp.name} (${vp.width}x${vp.height})...`);
      const res = await auditViewport(browser, baseUrl, vp);
      results.push(res);
      console.log(`   -> ${vp.name}: ${res.pass ? 'PASS' : 'FAIL'}`);
    }

    const allPass = results.every((r) => r.pass);
    const report = {
      timestamp: new Date().toISOString(),
      pass: allPass,
      summary: {
        totalViewports: results.length,
        passedViewports: results.filter((r) => r.pass).length,
        failedViewports: results.filter((r) => !r.pass).map((r) => r.viewport)
      },
      results
    };

    const reportPath = path.join(ARTIFACTS_DIR, 'report.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    console.log(`4) Report written to ${reportPath}`);

    if (!allPass) {
      console.error('AUDIT FAILED. Inspect audit-artifacts/report.json for details.');
      process.exitCode = 1;
    } else {
      console.log('ALL AUDIT CHECKS PASSED!');
    }
  } finally {
    if (browser) await browser.close();
    killProcessTree(serverProc);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
