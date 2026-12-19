import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'audit-artifacts');
const INDEX_URL = pathToFileURL(path.join(ROOT, 'index.html')).href;

const VIEWPORTS = [
  { name: 'mobile-portrait', width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: 'mobile-landscape', width: 844, height: 390, isMobile: true, hasTouch: true },
  { name: 'desktop', width: 1280, height: 800, isMobile: false, hasTouch: false }
];

async function checkWebglNonBlank(page, pngBuf) {
  const dataUrl = `data:image/png;base64,${pngBuf.toString('base64')}`;
  return page.evaluate(async (src) => {
    const c = document.querySelector('#stage-3d canvas');
    if (!c || c.width <= 0 || c.height <= 0) return { pass: false, reason: 'missing canvas' };
    const img = new Image();
    img.src = src;
    await img.decode();
    const cv = document.createElement('canvas');
    cv.width = img.width;
    cv.height = img.height;
    const ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const buckets = new Set();
    for (let r = 1; r < 10; r++) {
      for (let col = 1; col < 10; col++) {
        const d = ctx.getImageData(Math.floor((col / 10) * img.width), Math.floor((r / 10) * img.height), 1, 1).data;
        buckets.add(`${d[0] >> 4},${d[1] >> 4},${d[2] >> 4}`);
      }
    }
    return { pass: buckets.size >= 5, buckets: buckets.size };
  }, dataUrl);
}

async function checkLayout(page) {
  return page.evaluate(() => {
    const scrollW = document.documentElement.scrollWidth;
    const innerW = window.innerWidth;
    const isVis = (el) => {
      if (!el) return false;
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05) return false;
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    };

    const sels = ['#assistant-fab', '.hud-top-right', '#coding-sheet'];
    const rects = sels
      .map((sel) => document.querySelector(sel))
      .filter(isVis)
      .map((el) => ({ id: el.id || el.className, r: el.getBoundingClientRect() }));
    const overlaps = [];
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i].r;
        const b = rects[j].r;
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox > 4 && oy > 4) overlaps.push({ a: rects[i].id, b: rects[j].id, ox: Math.round(ox), oy: Math.round(oy) });
      }
    }

    const clippedStuds = [];
    const pal = document.getElementById('lego-palette');
    if (pal && isVis(pal)) {
      const pr = pal.getBoundingClientRect();
      const stud = pal.querySelector('.lego-chip.has-studs .lego-studs');
      if (stud && isVis(stud)) {
        const sr = stud.getBoundingClientRect();
        if (sr.top < pr.top - 1 || sr.left < pr.left - 1) {
          clippedStuds.push({ where: 'palette', studTop: Math.round(sr.top), containerTop: Math.round(pr.top) });
        }
      }
    }

    return {
      overflowPass: scrollW <= innerW + 1,
      collisionPass: overlaps.length === 0,
      overlaps,
      studClipPass: clippedStuds.length === 0,
      clippedStuds
    };
  });
}

async function auditViewport(browser, vp) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    isMobile: vp.isMobile,
    hasTouch: vp.hasTouch
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`PAGEERROR: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`CONSOLE: ${m.text()}`);
  });

  const e2e = {};
  try {
    await page.goto(INDEX_URL, { waitUntil: 'load' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(350);

    // 0. First-launch Student Onboarding verification
    const onboardingVisible = await page.evaluate(() => !document.getElementById('student-onboarding').hidden);
    const deptOptions = await page.evaluate(() =>
      Array.from(document.querySelectorAll('#student-dept option'))
        .filter((o) => o.value)
        .map((o) => o.value)
    );
    if (vp.name === 'desktop') {
      await page.screenshot({ path: path.join(OUT, 'v6-desktop-onboarding.png') });
    }
    await page.fill('#student-name', 'Zeynep Yılmaz');
    await page.fill('#student-number', '1042');
    await page.selectOption('#student-dept', 'Görsel Yetenek + Müzik');
    await page.click('#btn-student-submit');
    await page.waitForTimeout(160);
    const badgeText = (await page.textContent('#student-badge-text'))?.trim() || '';
    e2e.studentOnboarding =
      onboardingVisible &&
      deptOptions.length === 5 &&
      badgeText.includes('Zeynep Yılmaz') &&
      badgeText.includes('1042') &&
      badgeText.includes('Görsel Yetenek + Müzik');

    // 1. Enter Chapter 1 via portal transition
    await page.click('#btn-boot-new');
    await page.waitForFunction(() => document.body.dataset.screen === 'game', null, { timeout: 22000 });
    await page.waitForTimeout(800);

    const gameplayPng = await page.screenshot({ path: path.join(OUT, `v6-${vp.name}-gameplay.png`) });
    const webgl = await checkWebglNonBlank(page, gameplayPng);
    const layout = await checkLayout(page);

    // Switch to 2x speed for fast crisp E2E runs
    await page.click('#btn-speed');
    await page.waitForTimeout(60);

    // Helper: real pointer drag-and-drop from palette chip directly onto workspace center
    const dragPaletteToWorkspace = async (kind) => {
      const chip = page.locator(`#lego-palette .lego-chip[data-palette-kind="${kind}"]`);
      const ws = page.locator('#lego-workspace');
      const cb = await chip.boundingBox();
      const wb = await ws.boundingBox();
      if (!cb || !wb) throw new Error(`Missing bbox for ${kind}`);
      await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2);
      await page.mouse.down();
      await page.mouse.move(wb.x + wb.width / 2, wb.y + wb.height - 14, {
        steps: 8
      });
      await page.mouse.up();
      await page.waitForTimeout(100);
    };

    // 2. Intentional error case #1: empty program
    await page.click('#btn-run');
    await page.waitForTimeout(140);
    const emptyErr = await page.evaluate(() => document.getElementById('sheet-feedback').classList.contains('is-error'));

    // 2b. Single ilerle() moves cleanly without red crash error!
    await dragPaletteToWorkspace('ilerle');
    await page.click('#btn-run');
    await page.waitForTimeout(450);
    const singleIlerleNoRedError = await page.evaluate(
      () => !document.getElementById('sheet-feedback').classList.contains('is-error')
    );
    await page.click('#btn-clear');
    await page.waitForTimeout(100);

    // Intentional error case #2: drag etkiles() directly onto workspace and run on empty step 1 -> error highlight & recovery
    await dragPaletteToWorkspace('etkiles');
    const afterDragCount = (await page.textContent('#block-count'))?.trim();
    await page.click('#btn-run');
    await page.waitForTimeout(320);
    const logicErr = await page.evaluate(() => Boolean(document.querySelector('#lego-tree .lego-node.is-error')));
    await page.click('#btn-clear');
    await page.waitForTimeout(100);
    e2e.directDragAndErrorRecovery =
      emptyErr &&
      singleIlerleNoRedError &&
      afterDragCount === '1 blok' &&
      logicErr &&
      (await page.textContent('#block-count'))?.trim() === '0 blok';

    // 3. Step-back error recovery test: run [ilerle(), ilerle(), ilerle()] -> MISSED_PART rolls back 1 step to Step 2 (NOT Step 0!)
    await dragPaletteToWorkspace('ilerle');
    await dragPaletteToWorkspace('ilerle');
    await dragPaletteToWorkspace('ilerle');
    await page.waitForTimeout(120);
    await page.click('#btn-run');
    await page.waitForFunction(
      () => document.getElementById('sheet-feedback').classList.contains('is-error'),
      null,
      { timeout: 10000 }
    );
    const rolledBackFeedback = (await page.textContent('#sheet-feedback')) || '';
    const rolledBackToStep2 = rolledBackFeedback.includes('Adım 2 noktasına geri dönüldü');

    // Fix ONLY from Step 2: remove last failing ilerle(), add etkiles() + ilerle(), and run from Step 2 checkpoint -> Victory!
    await page.locator('#lego-tree .lego-node .lego-del').last().click();
    await page.waitForTimeout(90);
    await dragPaletteToWorkspace('etkiles');
    await dragPaletteToWorkspace('ilerle');
    await page.waitForTimeout(120);
    const assembledCount = (await page.textContent('#block-count'))?.trim();
    const hasForBlock = await page.evaluate(() => Boolean(document.querySelector('[data-palette-kind="for"]')));
    e2e.zeroForAndStepBackRecovery = rolledBackToStep2 && assembledCount === '4 blok' && !hasForBlock;

    // Run fixed program from Step 2 checkpoint -> wait for Victory modal
    await page.click('#btn-run');
    await page.waitForFunction(
      () => document.getElementById('v3-modal').open && document.getElementById('v3-modal').dataset.modalId === 'victory',
      null,
      { timeout: 15000 }
    );
    await page.waitForTimeout(260);
    await page.screenshot({ path: path.join(OUT, `v6-${vp.name}-victory.png`) });
    e2e.chapter1Completed = true;

    // Click Sonraki Bölüm -> verify seamless transition to Chapter 2
    await page.click('#m-next');
    await page.waitForTimeout(900);
    const ch2Pill = (await page.textContent('#chapter-pill'))?.trim();
    e2e.transitionedToChapter2 = ch2Pill === 'Bölüm 2/6';
    if (vp.name === 'desktop') {
      await page.screenshot({ path: path.join(OUT, 'v6-desktop-ch2-seamless.png') });
    }

    // 4. Settings audio slider & Chapter selector (strict single-overlay rule)
    await page.click('#assistant-fab');
    await page.waitForTimeout(140);
    await page.click('#btn-settings');
    await page.waitForTimeout(180);
    const settingsSingle = await page.evaluate(() => {
      const popHidden = document.getElementById('assistant-popover').hidden;
      const dlg = document.getElementById('v3-modal');
      return popHidden && dlg.open && dlg.dataset.modalId === 'settings';
    });
    // Adjust SFX slider
    await page.locator('input[data-vol="sfx"]').fill('55');
    await page.locator('input[data-vol="sfx"]').dispatchEvent('input');
    const sfxLabel = (await page.textContent('[data-vol-val="sfx"]'))?.trim();

    await page.click('#m-open-chapters');
    await page.waitForTimeout(160);
    const ch2Unlocked = await page.evaluate(() => {
      const btn = document.querySelector('button[data-ch="1"]');
      return Boolean(btn && !btn.disabled);
    });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
    e2e.settingsAndChapters = settingsSingle && sfxLabel === '%55' && ch2Unlocked;

    const pass =
      errors.length === 0 &&
      webgl.pass &&
      layout.overflowPass &&
      layout.collisionPass &&
      layout.studClipPass &&
      Object.values(e2e).every(Boolean);

    return { viewport: vp.name, pass, errors, webgl, layout, e2e };
  } finally {
    await ctx.close();
  }
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  console.log('1) Building RoboxV6...');
  execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });

  console.log('2) Running Phase 2 3-viewport E2E audit directly over file://...');
  const browser = await chromium.launch({
    headless: true,
    channel: 'chrome',
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']
  });

  try {
    const results = [];
    for (const vp of VIEWPORTS) {
      const r = await auditViewport(browser, vp);
      results.push(r);
      console.log(`   -> ${vp.name}: ${r.pass ? 'PASS' : 'FAIL'}`, r.errors.length ? r.errors : '');
    }
    fs.writeFileSync(path.join(OUT, 'phase2-report.json'), JSON.stringify(results, null, 2));
    if (!results.every((r) => r.pass)) process.exitCode = 1;
    else console.log('ALL PHASE 2 AUDIT CHECKS PASSED!');
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
