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

async function checkLayout(page, stateName) {
  return page.evaluate((st) => {
    const scrollW = document.documentElement.scrollWidth;
    const innerW = window.innerWidth;
    const isVis = (el) => {
      if (!el) return false;
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05) return false;
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    };

    // Check HUD / Sheet collisions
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

    // Check Lego stud clipping in palette & workspace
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
    const ws = document.getElementById('lego-workspace');
    if (ws && isVis(ws)) {
      const wr = ws.getBoundingClientRect();
      const stud = ws.querySelector('.lego-node > .lego-head .lego-studs');
      if (stud && isVis(stud)) {
        const sr = stud.getBoundingClientRect();
        if (sr.top < wr.top - 1 || sr.left < wr.left - 1) {
          clippedStuds.push({ where: 'workspace', studTop: Math.round(sr.top), containerTop: Math.round(wr.top) });
        }
      }
    }

    // Check WebGL canvas exists and is non-zero
    const c = document.querySelector('#stage-3d canvas');
    const webglOk = Boolean(c && c.width > 0 && c.height > 0);

    return {
      state: st,
      overflowPass: scrollW <= innerW + 1,
      overlaps,
      collisionPass: overlaps.length === 0,
      clippedStuds,
      studClipPass: clippedStuds.length === 0,
      webglOk
    };
  }, stateName);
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

  try {
    await page.goto(INDEX_URL, { waitUntil: 'load' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(400);

    await page.click('#btn-boot-new');
    await page.waitForFunction(() => document.body.dataset.screen === 'game', null, { timeout: 8000 });
    await page.waitForTimeout(900);

    // Add a for C-frame + nested x += 1 brick to verify Lego studs & dark-slate workspace visually
    const isBottom = (await page.evaluate(() => document.getElementById('coding-sheet').dataset.layout)) === 'bottom';
    const catSel = isBottom ? '#cat-tabs-portrait' : '#cat-tabs';
    await page.locator(`${catSel} .cat-tab[data-cat="Kontrol"]`).click();
    await page.waitForTimeout(100);
    await page.locator('#lego-palette .lego-chip[data-key=\'"for"\']').click();
    await page.waitForTimeout(80);
    await page.locator('#lego-tree > .lego-slot.is-end').click();
    await page.waitForTimeout(100);

    await page.locator(`${catSel} .cat-tab[data-cat="Hareket"]`).click();
    await page.waitForTimeout(100);
    await page.locator('#lego-palette .lego-chip[data-key=\'"x"\']').click();
    await page.waitForTimeout(80);
    await page.locator('#lego-tree .lego-cbody .lego-slot.is-end').click();
    await page.waitForTimeout(250);

    const layout = await checkLayout(page, 'gameplay-bricks');
    await page.screenshot({ path: path.join(OUT, `phase1-${vp.name}.png`) });

    const pass = errors.length === 0 && layout.overflowPass && layout.collisionPass && layout.studClipPass && layout.webglOk;
    return { viewport: vp.name, pass, errors, layout };
  } finally {
    await ctx.close();
  }
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  console.log('1) Building RoboxV6...');
  execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });

  console.log('2) Auditing 3 viewports directly over file://...');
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
    fs.writeFileSync(path.join(OUT, 'phase1-report.json'), JSON.stringify(results, null, 2));
    if (!results.every((r) => r.pass)) process.exitCode = 1;
    else console.log('ALL PHASE 1 CHECKS PASSED!');
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
