// RoboxV11 Oyun Sonu: "Sunağı doldurarak prensesi kurtar" özel final bölümü & sürpriz dede sahnesi
(function (R) {
  'use strict';

  const { hero, px, light, random, makeCanvas } = R.PixelArt;
  const { round, sin, cos, floor, min, max, abs } = Math;

  const H = 308;
  const GROUND = 242;

  const BLOCKS = [
    { id: 'if_enough', label: 'if (Çanta >= 5)', kind: 'ctrl' },
    { id: 'if_less', label: 'if (Çanta < 3)', kind: 'ctrl' },
    { id: 'fill_altar', label: 'Sunağa kristalleri yerleştir', kind: 'act' },
    { id: 'open_grand', label: 'Görkemli kapıyı aç', kind: 'act' },
    { id: 'step_in', label: 'Kapıya ilerle', kind: 'act' },
  ];

  let overlay = null;
  let canvas = null;
  let g = null;
  let W = 560;
  let active = false;
  let rafId = 0;
  let lastT = 0;
  let layers = null;
  let particles = null;
  let bursts = [];

  // Interactive program state
  let program = []; // array of block ids
  let phase = 'edit'; // 'edit' | 'altar' | 'doors' | 'tease' | 'dede' | 'shock' | 'explode'
  let phaseT = 0;
  let altarCrystals = 0;
  let doorOpenPct = 0;
  let dedeXOffset = 0;
  let heroProgress = 0;
  let shakeAmp = 0;
  let flashAlpha = 0;
  let audioCtx = null;

  function playNote(freq, dur = 0.2, type = 'triangle', vol = 0.16, delay = 0, slideTo = null) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioCtx ||= new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const t = audioCtx.currentTime + delay;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {}
  }

  function playFanfare() {
    [392, 523.25, 659.25, 783.99].forEach((f, i) => playNote(f, 0.26, 'triangle', 0.16, i * 0.11));
  }

  function playPlotTwistSound() {
    // Komik "wah-wah-waaaah" trombon efekti
    playNote(370, 0.24, 'sawtooth', 0.1, 0, 355);
    playNote(349.23, 0.24, 'sawtooth', 0.1, 0.26, 332);
    playNote(329.63, 0.26, 'sawtooth', 0.1, 0.52, 312);
    playNote(293.66, 0.65, 'sawtooth', 0.11, 0.8, 255);
  }

  function playShockScream() {
    // Şok çığlığı / panik yükselişi
    playNote(520, 0.32, 'square', 0.09, 0, 960);
    playNote(740, 0.48, 'sawtooth', 0.08, 0.25, 1180);
  }

  function playExplosionSound() {
    // 8-bit çizgi film patlama sesi (gürültü + derin bas patlaması)
    playNote(150, 0.65, 'sawtooth', 0.18, 0, 32);
    playNote(95, 0.75, 'triangle', 0.2, 0.02, 24);
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioCtx ||= new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const len = floor(audioCtx.sampleRate * 0.55);
      const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.8);
      }
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const gain = audioCtx.createGain();
      gain.gain.value = 0.22;
      src.connect(gain).connect(audioCtx.destination);
      src.start();
    } catch {}
  }

  function spawnBurst(x, y, color, count = 18) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const sp = 28 + Math.random() * 64;
      bursts.push({
        x,
        y,
        vx: cos(a) * sp,
        vy: sin(a) * sp - 28,
        life: 0.7 + Math.random() * 0.45,
        maxLife: 1.15,
        color,
        size: Math.random() < 0.5 ? 3 : 2,
      });
    }
  }

  function injectStyles() {
    if (document.getElementById('robox-finale-style')) return;
    const style = document.createElement('style');
    style.id = 'robox-finale-style';
    style.textContent = `
      #finale-overlay {
        position: fixed;
        inset: 0;
        z-index: 46;
        background: #130b1c;
        color: #fff2d9;
        display: flex;
        padding: max(8px, env(safe-area-inset-top)) max(10px, env(safe-area-inset-right))
          max(8px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left));
      }
      #finale-overlay[hidden] { display: none; }
      .fin-shell {
        width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column;
        gap: 8px;
        background: #211a2c;
        clip-path: var(--cut);
        box-shadow:
          inset 0 0 0 3px #cf8b50,
          inset 0 0 0 6px #3c2635,
          inset 0 -6px #140d1d;
        padding: 10px 12px;
        min-height: 0;
      }
      .fin-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex: none;
        flex-wrap: wrap;
      }
      .fin-top-left {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .fin-mission-pill {
        font-size: 0.84em;
        font-weight: 700;
        color: #ffe39c;
        background: #3a2232;
        padding: 4px 10px;
        clip-path: var(--cut);
        box-shadow: inset 0 0 0 1px #c78349;
      }
      .fin-bag-pill {
        font-size: 0.8em;
        font-weight: 700;
        color: #9ff7d4;
        background: #162e33;
        padding: 4px 9px;
        border: 1px solid #4cc9ad;
      }
      .fin-main {
        flex: 1 1 auto;
        min-height: 0;
        display: grid;
        grid-template-columns: minmax(0, 1.65fr) minmax(270px, 380px);
        gap: 10px;
      }
      .fin-stage {
        position: relative;
        min-height: 0;
        background: #140c1a;
        border: 3px solid #8a5640;
        overflow: hidden;
      }
      #finale-canvas {
        width: 100%;
        height: 100%;
        display: block;
        image-rendering: pixelated;
      }
      .fin-panel {
        min-height: 0;
        overflow-y: auto;
        background: #181224;
        border: 2px solid #5a4870;
        padding: 10px 11px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .fin-panel h2 {
        margin: 0;
        font-size: 0.98em;
        color: #ffd588;
      }
      .fin-note {
        margin: 0;
        font-size: 0.78em;
        line-height: 1.4;
        color: #ded3ee;
      }
      .fin-palette {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
      }
      .fin-blk-btn {
        background: #2b213d;
        color: #fff3da;
        border: 2px solid #6b5688;
        padding: 5px 8px;
        font: 700 0.75em 'Kode Mono', monospace;
        cursor: pointer;
      }
      .fin-blk-btn.ctrl {
        background: #47253a;
        border-color: #d67a9f;
        color: #ffd6e6;
      }
      .fin-blk-btn:hover {
        border-color: #ffd588;
        filter: brightness(1.1);
      }
      .fin-prog {
        flex: 1 1 auto;
        min-height: 92px;
        background: #110d1b;
        border: 2px solid #43355c;
        padding: 7px;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .fin-prog-empty {
        color: #8f80a8;
        font-size: 0.76em;
        margin: auto;
        text-align: center;
      }
      .fin-prog-line {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        padding: 4px 8px;
        font-size: 0.76em;
        font-weight: 700;
        background: #221b33;
        border-left: 3px solid #6be6a2;
        color: #ebfff4;
      }
      .fin-prog-line.ctrl {
        background: #3d2133;
        border-left-color: #f28fb3;
        color: #ffe0ec;
      }
      .fin-prog-line.indented {
        margin-left: 16px;
      }
      .fin-del {
        background: transparent;
        border: 0;
        color: #ff9aa2;
        cursor: pointer;
        font: 700 12px monospace;
      }
      .fin-err {
        margin: 0;
        padding: 5px 8px;
        background: #4b1d28;
        border: 1px solid #e06a74;
        color: #ffd3d7;
        font-size: 0.76em;
      }
      .fin-actions {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
      }
      .fin-run-btn {
        flex: 1;
        min-height: 36px;
        font-size: 0.86em;
        --face: #6be6a2;
        --edge: #9df9bc;
        --low: #2d8f65;
        color: #102d29;
      }
      .fin-sub-btn {
        min-height: 36px;
        padding: 0 10px;
        font-size: 0.78em;
        background: #2d233d;
        color: #e6daf5;
        border: 2px solid #5c4a75;
        cursor: pointer;
      }
      .fin-victory-box {
        background: #291a2e;
        border: 2px solid #ffd588;
        padding: 10px;
        display: flex;
        flex-direction: column;
        gap: 7px;
      }
      .fin-victory-box b {
        color: #ffd588;
        font-size: 0.92em;
      }
      .fin-victory-box p {
        margin: 0;
        font-size: 0.8em;
        line-height: 1.45;
        color: #fff2d9;
      }
      @media (max-width: 900px) {
        .fin-main {
          grid-template-columns: minmax(0, 1.35fr) minmax(225px, 1fr);
        }
      }
    `;
    document.head.appendChild(style);
  }

  function ensureOverlay() {
    if (overlay) return overlay;
    injectStyles();
    overlay = document.createElement('section');
    overlay.id = 'finale-overlay';
    overlay.setAttribute('aria-label', 'Oyun Sonu Özel Görevi');
    overlay.hidden = true;
    overlay.innerHTML = `
      <div class="fin-shell">
        <header class="fin-top">
          <div class="fin-top-left">
            <span class="auth-kicker">ROBOX V11 · FİNAL</span>
            <span class="fin-mission-pill">👑 Görev: Sunağı doldurarak prensesi kurtar!</span>
            <span id="fin-bag-pill" class="fin-bag-pill">💎 Çanta: 5 / 5 Kristal</span>
          </div>
          <button id="btn-fin-close" type="button" class="fin-sub-btn">✕ Çıkış</button>
        </header>
        <div class="fin-main">
          <div class="fin-stage">
            <canvas id="finale-canvas" aria-label="Final sahnesi"></canvas>
          </div>
          <aside class="fin-panel">
            <h2>Sunağı Doldurarak Prensesi Kurtar</h2>
            <p class="fin-note">
              10 bölüm boyunca topladığın <b>5 kristal</b> çantanda! Koşul bloğuyla yeterli kristalin olduğunu kontrol et, kristalleri sunağa yerleştir ve görkemli kapıyı aç.
            </p>
            <div id="fin-palette" class="fin-palette"></div>
            <div id="fin-prog" class="fin-prog"></div>
            <p id="fin-err" class="fin-err" hidden></p>
            <div id="fin-controls" class="fin-actions">
              <button id="btn-fin-run" type="button" class="pixel fin-run-btn">▶ Çalıştır</button>
              <button id="btn-fin-clear" type="button" class="fin-sub-btn">Temizle</button>
            </div>
            <div id="fin-victory" class="fin-victory-box" hidden>
              <b>😂 Sürpriz Son!</b>
              <p>“Ne oldu, beni beğenemedin mi şövalyemmm?” — 10 bölümü ve gizli finali tamamladın! <span id="fin-countdown"></span></p>
              <div class="fin-actions">
                <button id="btn-fin-replay" type="button" class="pixel fin-run-btn">🔄 Tekrar İzle</button>
                <button id="btn-fin-exit" type="button" class="fin-sub-btn">🏠 Başlangıç Ekranı</button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    canvas = overlay.querySelector('#finale-canvas');
    g = canvas.getContext('2d', { alpha: false });

    const pal = overlay.querySelector('#fin-palette');
    pal.innerHTML = BLOCKS.map(
      (b) =>
        `<button type="button" class="fin-blk-btn ${b.kind}" data-bid="${b.id}">+ ${b.label}</button>`
    ).join('');
    pal.addEventListener('click', (e) => {
      if (phase !== 'edit') return;
      const btn = e.target.closest('[data-bid]');
      if (!btn) return;
      if (program.length >= 6) return;
      program.push(btn.dataset.bid);
      renderProgram();
    });

    overlay.querySelector('#fin-prog').addEventListener('click', (e) => {
      if (phase !== 'edit') return;
      const del = e.target.closest('[data-del]');
      if (!del) return;
      program.splice(Number(del.dataset.del), 1);
      renderProgram();
    });

    overlay.querySelector('#btn-fin-clear').addEventListener('click', () => {
      if (phase !== 'edit') return;
      program = [];
      renderProgram();
    });
    overlay.querySelector('#btn-fin-run').addEventListener('click', runFinaleProgram);
    overlay.querySelector('#btn-fin-close').addEventListener('click', close);
    overlay.querySelector('#btn-fin-exit').addEventListener('click', returnToStart);
    overlay.querySelector('#btn-fin-replay').addEventListener('click', () => {
      startCinematic();
    });

    return overlay;
  }

  function setError(msg) {
    const el = overlay?.querySelector('#fin-err');
    if (!el) return;
    el.textContent = msg || '';
    el.hidden = !msg;
  }

  function renderProgram() {
    const box = overlay.querySelector('#fin-prog');
    setError('');
    if (!program.length) {
      box.innerHTML = '<div class="fin-prog-empty">Yukarıdaki bloklara dokunarak final programını kur.</div>';
      return;
    }
    let hasIf = false;
    box.innerHTML = program
      .map((id, i) => {
        const b = BLOCKS.find((x) => x.id === id);
        const isCtrl = b.kind === 'ctrl';
        const indented = !isCtrl && hasIf;
        if (isCtrl) hasIf = true;
        return (
          `<div class="fin-prog-line ${b.kind} ${indented ? 'indented' : ''}">` +
          `<span>${i + 1}. ${b.label}</span>` +
          `<button type="button" class="fin-del" data-del="${i}" title="Sil">✕</button>` +
          `</div>`
        );
      })
      .join('');
  }

  function runFinaleProgram() {
    if (phase !== 'edit') return;
    if (!program.length) {
      return setError('Önce yukarıdan blok ekleyerek programını oluştur!');
    }
    if (program.includes('if_less') && !program.includes('if_enough')) {
      playNote(180, 0.25, 'sawtooth', 0.1, 0, 130);
      return setError('Çantanda 5 kristal var! "if (Çanta < 3)" koşulu YANLIŞ çıkar, "if (Çanta >= 5)" kullan.');
    }
    const ifIdx = program.indexOf('if_enough');
    const altarIdx = program.indexOf('fill_altar');
    const openIdx = program.indexOf('open_grand');
    if (ifIdx === -1) {
      playNote(180, 0.25, 'sawtooth', 0.1, 0, 130);
      return setError('Önce çantanda yeterli kristal olduğunu "if (Çanta >= 5)" bloğuyla kontrol et!');
    }
    if (altarIdx === -1 || altarIdx < ifIdx) {
      playNote(180, 0.25, 'sawtooth', 0.1, 0, 130);
      return setError('Koşulun içine "Sunağa kristalleri yerleştir" bloğunu ekle!');
    }
    if (openIdx === -1 || openIdx < altarIdx) {
      playNote(180, 0.25, 'sawtooth', 0.1, 0, 130);
      return setError('Sunağı doldurduktan sonra "Görkemli kapıyı aç" bloğunu ekle!');
    }
    setError('');
    startCinematic();
  }

  function startCinematic() {
    phase = 'altar';
    phaseT = 0;
    altarCrystals = 0;
    doorOpenPct = 0;
    dedeXOffset = 0;
    heroProgress = 0;
    shakeAmp = 0;
    flashAlpha = 0;
    bursts = [];
    overlay.querySelector('#fin-controls').hidden = true;
    overlay.querySelector('#fin-victory').hidden = true;
    overlay.querySelector('#fin-bag-pill').textContent = '💎 Çanta: 5 / 5 Kristal';
  }

  function resizeCanvas() {
    if (!canvas || !g) return;
    const cw = canvas.clientWidth || 640;
    const ch = canvas.clientHeight || 360;
    const nextW = max(280, min(1400, round((H * cw) / max(1, ch))));
    if (canvas.width !== nextW || canvas.height !== H) {
      W = nextW;
      canvas.width = W;
      canvas.height = H;
    } else {
      W = nextW;
    }
    g.imageSmoothingEnabled = false;
  }

  function drawAltar(x, y, count, t) {
    // Ancient carved stone altar with 5 crystal sockets
    px(g, x - 34, y - 8, 68, 8, '#1a111f');
    px(g, x - 30, y - 28, 60, 22, '#2d1e32');
    px(g, x - 26, y - 26, 52, 18, '#4a3142');
    px(g, x - 34, y - 34, 68, 8, '#241628');
    px(g, x - 32, y - 33, 64, 4, '#a6623c');
    px(g, x - 30, y - 33, 60, 2, '#f3b567');

    for (let i = 0; i < 5; i++) {
      const sx = x - 22 + i * 11;
      const sy = y - 37;
      px(g, sx - 3, sy - 10, 7, 12, '#1a1120');
      if (i < count) {
        const bob = round(sin(t * 5 + i) * 1.5);
        px(g, sx - 2, sy - 12 + bob, 5, 11, '#ffcf5c');
        px(g, sx - 1, sy - 14 + bob, 3, 13, '#fff9b8');
        light(g, sx, sy - 8, 16, '#ffb833', 0.45);
      } else {
        px(g, sx - 2, sy - 8, 5, 8, '#362742');
      }
    }
    if (count >= 5) {
      light(g, x, y - 42, 54, '#ffd86b', 0.42 + 0.1 * sin(t * 6));
    }
  }

  function drawGrandDoor(x, y, openPct, t) {
    const archW = 92;
    const archH = 126;
    const topY = y - archH;

    // Outer ornate temple arch
    px(g, x - archW / 2 - 14, topY - 12, archW + 28, archH + 12, '#1d1223');
    px(g, x - archW / 2 - 10, topY - 8, archW + 20, archH + 8, '#4c2c38');
    px(g, x - archW / 2 - 10, topY - 8, archW + 20, 4, '#f3b567');
    px(g, x - archW / 2 - 6, topY - 4, archW + 12, archH + 4, '#7d4736');
    // Crown emblem at top of gate
    px(g, x - 14, topY - 18, 28, 10, '#cf8b42');
    px(g, x - 10, topY - 22, 5, 6, '#ffe082');
    px(g, x - 2, topY - 25, 5, 9, '#ffe082');
    px(g, x + 6, topY - 22, 5, 6, '#ffe082');

    // Interior golden hall glow when opening
    px(g, x - archW / 2, topY, archW, archH, openPct > 0.05 ? '#3b242c' : '#120a18');
    if (openPct > 0.05) {
      light(g, x, y - 58, 76 * openPct, '#ffd978', 0.52 * openPct);
      px(g, x - round((archW / 2) * openPct), topY + 6, round(archW * openPct), archH - 6, '#5c332d');
      px(g, x - round((archW / 2 - 8) * openPct), topY + 14, round((archW - 16) * openPct), archH - 14, '#ffb95e33');
    }

    // Two heavy double doors sliding/swinging open
    const leafW = round((archW / 2) * (1 - openPct * 0.86));
    if (leafW > 2) {
      // Left door leaf
      px(g, x - archW / 2, topY, leafW, archH, '#5b2826');
      px(g, x - archW / 2 + 2, topY + 4, max(1, leafW - 4), archH - 8, '#7a382c');
      px(g, x - archW / 2, topY, leafW, 3, '#e8a855');
      px(g, x - archW / 2 + leafW - 5, y - 58, 4, 10, '#ffd878');
      // Right door leaf
      const rx = x + archW / 2 - leafW;
      px(g, rx, topY, leafW, archH, '#5b2826');
      px(g, rx + 2, topY + 4, max(1, leafW - 4), archH - 8, '#7a382c');
      px(g, rx, topY, leafW, 3, '#e8a855');
      px(g, rx + 1, y - 58, 4, 10, '#ffd878');
    }
    if (openPct > 0.2) {
      // Sparkles in doorway
      for (let i = 0; i < 6; i++) {
        const sy = y - 15 - ((t * 28 + i * 19) % 96);
        const sx = x + round(sin(t * 3 + i * 2) * 24 * openPct);
        px(g, sx, round(sy), 2, 2, '#fff5b8');
      }
    }
  }

  // Piksel-art komik yaşlı, kel, uzun sakallı, çirkin ve şişko dede!
  function drawSiskoDede(x, y, t) {
    const waddle = round(sin(t * 7) * 2);
    const bounce = abs(round(sin(t * 7) * 2));
    const dy = y - bounce;

    // Ground shadow
    px(g, x - 26, y - 2, 52, 4, 'rgba(10,5,18,0.65)');

    // Short stubby legs & slippers
    px(g, x - 14 + waddle, dy - 14, 10, 12, '#3d2838');
    px(g, x + 4 - waddle, dy - 14, 10, 12, '#3d2838');
    px(g, x - 17 + waddle, dy - 4, 14, 5, '#7a3c2b');
    px(g, x + 3 - waddle, dy - 4, 14, 5, '#7a3c2b');

    // BIG ROUND CHUBBY BELLY (Şişko göbek!)
    px(g, x - 27, dy - 52, 54, 38, '#5a2342'); // royal-pinkish funny robe
    px(g, x - 29, dy - 46, 58, 28, '#6e2c52');
    px(g, x - 23, dy - 50, 46, 34, '#873866');
    // Belt tightly squeezing big belly
    px(g, x - 29, dy - 30, 58, 6, '#2a1624');
    px(g, x - 6, dy - 31, 12, 8, '#f5c25b');
    px(g, x - 3, dy - 29, 6, 4, '#2a1624');

    // Chubby arms waving playfully
    const wave = round(sin(t * 6) * 5);
    px(g, x - 35, dy - 44 + wave, 9, 18, '#7a305b');
    px(g, x - 36, dy - 28 + wave, 9, 7, '#e2a988'); // left hand
    px(g, x + 26, dy - 48 - wave, 9, 18, '#7a305b');
    px(g, x + 27, dy - 53 - wave, 9, 7, '#e2a988'); // right hand raised

    // BALD SHINY HEAD (Kel kafa!)
    px(g, x - 16, dy - 80, 32, 30, '#e3aa88');
    px(g, x - 14, dy - 84, 28, 34, '#eab494');
    // Shiny bald glare on top of scalp!
    px(g, x - 7, dy - 82, 9, 3, '#fff0dc');
    px(g, x - 5, dy - 79, 5, 2, '#ffffff');
    // Tiny funny crooked princess tiara on bald head!
    px(g, x + 2, dy - 89, 12, 4, '#f5c25b');
    px(g, x + 3, dy - 92, 2, 4, '#ffe98c');
    px(g, x + 7, dy - 94, 3, 6, '#ff6ba3');
    px(g, x + 12, dy - 91, 2, 3, '#ffe98c');

    // Side wisps of old gray hair + big goofy ears
    px(g, x - 20, dy - 70, 5, 9, '#d89b7a');
    px(g, x + 15, dy - 70, 5, 9, '#d89b7a');
    px(g, x - 18, dy - 74, 4, 6, '#cfcfd6');
    px(g, x + 14, dy - 74, 4, 6, '#cfcfd6');

    // Bushy messy eyebrows & goofy asymmetrical eyes (çirkin/komik surat)
    px(g, x - 12, dy - 74, 10, 3, '#c8c8d2');
    px(g, x + 2, dy - 75, 10, 3, '#c8c8d2');
    // Eyes (one big goofy eye, one winking/squinting)
    px(g, x - 10, dy - 70, 6, 5, '#ffffff');
    px(g, x - 8, dy - 69, 3, 3, '#1a1020');
    px(g, x + 4, dy - 69, 6, 4, '#ffffff');
    px(g, x + 6, dy - 68, 3, 2, '#1a1020');
    // Big bulbous bumpy nose + wart!
    px(g, x - 5, dy - 66, 11, 9, '#d4866e');
    px(g, x - 3, dy - 65, 7, 6, '#e3967d');
    px(g, x + 5, dy - 61, 3, 3, '#6e4038'); // wart

    // LONG FLOWING WHITE BEARD (Uzun sakal!)
    px(g, x - 16, dy - 58, 32, 16, '#dcdce6');
    px(g, x - 14, dy - 44, 28, 16, '#eef0f7');
    px(g, x - 11, dy - 30, 22, 14, '#dcdce6');
    px(g, x - 7, dy - 18, 14, 10, '#cfd2de');
    px(g, x - 4, dy - 10, 8, 6, '#eef0f7');

    // Cheeky toothy grin inside the beard (gap-toothed smile!)
    px(g, x - 8, dy - 56, 16, 6, '#4a1824');
    px(g, x - 6, dy - 56, 3, 3, '#fff9d6'); // 1 tooth
    px(g, x + 2, dy - 56, 3, 3, '#fff9d6'); // 1 tooth
  }

  function drawBubble(x, y, text, tone) {
    if (!text) return;
    g.font = 'bold 11px "Kode Mono", monospace';
    const tw = g.measureText(text).width;
    const bw = round(tw + 22);
    const bh = 26;
    const bx = min(W - bw - 10, max(10, round(x - bw / 2)));
    const by = max(12, round(y));
    const border = tone === 'dede' ? '#ff94c2' : tone === 'panic' ? '#ff5964' : '#ffd588';
    const bg = tone === 'dede' ? '#3a1630' : tone === 'panic' ? '#52101c' : '#241730';
    px(g, bx + 2, by + 3, bw, bh, 'rgba(8,4,14,0.72)');
    px(g, bx - 2, by - 2, bw + 4, bh + 4, border);
    px(g, bx, by, bw, bh, bg);
    const tipX = min(bx + bw - 12, max(bx + 12, round(x)));
    px(g, tipX - 3, by + bh, 6, 3, bg);
    px(g, tipX - 2, by + bh + 3, 4, 2, border);
    g.fillStyle = tone === 'panic' ? '#fff0a8' : '#fff8e8';
    g.textAlign = 'center';
    g.fillText(text, bx + bw / 2, by + 17);
  }

  function drawPixelHeart(x, y, col) {
    px(g, x - 3, y - 2, 2, 2, col);
    px(g, x + 1, y - 2, 2, 2, col);
    px(g, x - 4, y, 8, 2, col);
    px(g, x - 3, y + 2, 6, 2, col);
    px(g, x - 1, y + 4, 2, 2, col);
  }

  function drawExplosionCloud(x, y, age, t) {
    if (age < 1.15) {
      const r = round(18 + age * 62);
      const alpha = max(0, 1 - age / 1.15);
      g.save();
      g.globalAlpha = alpha;
      light(g, x, y - 24, r * 1.4, '#ff7b29', 0.75);
      // Cartoon blocky fireball rings
      px(g, x - r, y - 24 - round(r * 0.7), r * 2, round(r * 1.4), '#d93829');
      const r2 = round(r * 0.74);
      px(g, x - r2, y - 24 - round(r2 * 0.75), r2 * 2, round(r2 * 1.5), '#ff9c2a');
      const r3 = round(r * 0.45);
      px(g, x - r3, y - 24 - round(r3 * 0.75), r3 * 2, round(r3 * 1.5), '#fff6a8');
      g.restore();

      if (age < 0.85) {
        g.fillStyle = '#fff9c4';
        g.font = 'bold 16px "Kode Mono", monospace';
        g.textAlign = 'center';
        g.fillText('BOOM!!', x, y - 56 - round(age * 24));
      }
    }

    // Smoking crater left behind where Lina exploded
    px(g, x - 24, y - 3, 48, 7, '#120a18');
    px(g, x - 18, y - 1, 36, 4, '#2d1a26');
    // Rising cartoon smoke puffs
    for (let i = 0; i < 4; i++) {
      const sy = y - 10 - ((t * 24 + i * 16) % 52);
      const sx = x + round(sin(t * 2.5 + i * 1.7) * 12);
      const sz = 6 + (i % 3) * 3;
      g.save();
      g.globalAlpha = max(0, 0.55 - (y - sy) / 85);
      px(g, sx - round(sz / 2), round(sy), sz, sz, '#8a7c96');
      g.restore();
    }
  }

  function tick(now) {
    if (!active) return;
    if (!lastT) lastT = now;
    const dt = min(0.08, max(0.001, (now - lastT) / 1000));
    lastT = now;
    const t = now * 0.001;

    resizeCanvas();
    if (!layers && R.makeLandscape) layers = R.makeLandscape();
    if (!particles) {
      const rng = random(999);
      particles = Array.from({ length: 60 }, () => [rng(), rng(), rng(), rng()]);
    }

    const altarX = round(W * 0.44);
    const doorX = round(W * 0.74);
    const linaStartX = round(W * 0.18);

    // Phase choreography
    if (phase === 'altar') {
      phaseT += dt;
      heroProgress = min(1, phaseT / 0.9);
      const nextCount = min(5, floor(max(0, phaseT - 0.7) / 0.45) + (phaseT > 0.7 ? 1 : 0));
      if (nextCount > altarCrystals) {
        altarCrystals = nextCount;
        playNote(440 + altarCrystals * 90, 0.2, 'triangle', 0.16);
        spawnBurst(altarX - 22 + (altarCrystals - 1) * 11, GROUND - 45, '#ffe078', 14);
        overlay.querySelector('#fin-bag-pill').textContent = `💎 Çanta: ${5 - altarCrystals} / 5 Kristal`;
      }
      if (phaseT >= 3.4) {
        phase = 'doors';
        phaseT = 0;
        playFanfare();
        spawnBurst(doorX, GROUND - 60, '#ffd588', 26);
      }
    } else if (phase === 'doors') {
      phaseT += dt;
      doorOpenPct = min(1, phaseT / 2.0);
      if (phaseT >= 2.3) {
        phase = 'tease';
        phaseT = 0;
      }
    } else if (phase === 'tease') {
      phaseT += dt;
      if (phaseT >= 2.2) {
        phase = 'dede';
        phaseT = 0;
        playPlotTwistSound();
        spawnBurst(doorX, GROUND - 50, '#ff94c2', 22);
      }
    } else if (phase === 'dede') {
      phaseT += dt;
      dedeXOffset = min(1, phaseT / 1.1);
      if (phaseT >= 2.3) {
        phase = 'shock';
        phaseT = 0;
        playShockScream();
      }
    } else if (phase === 'shock') {
      phaseT += dt;
      shakeAmp = min(5, phaseT * 3.5);
      if (phaseT >= 1.65) {
        phase = 'explode';
        phaseT = 0;
        shakeAmp = 12;
        flashAlpha = 0.92;
        playExplosionSound();
        const lxNow = round(linaStartX + (altarX - 58 - linaStartX) * heroProgress);
        spawnBurst(lxNow, GROUND - 34, '#fff4a8', 32);
        spawnBurst(lxNow, GROUND - 34, '#ff7733', 28);
        spawnBurst(lxNow, GROUND - 34, '#e63946', 24);
        overlay.querySelector('#fin-victory').hidden = false;
      }
    } else if (phase === 'explode') {
      phaseT += dt;
      shakeAmp = max(0, shakeAmp - dt * 16);
      flashAlpha = max(0, flashAlpha - dt * 2.2);
      const rem = max(0, Math.ceil(4.5 - phaseT));
      const cdEl = overlay?.querySelector('#fin-countdown');
      if (cdEl) cdEl.textContent = rem > 0 ? `(${rem} sn içinde başlangıca dönülüyor…)` : '';
      if (phaseT >= 4.5) {
        returnToStart();
        return;
      }
    }

    // Apply comical screen shake during shock & explosion
    g.save();
    if (shakeAmp > 0.2) {
      g.translate(round((Math.random() - 0.5) * shakeAmp * 2), round((Math.random() - 0.5) * shakeAmp * 2));
    }

    // Draw background forest
    g.fillStyle = '#240f24';
    g.fillRect(0, 0, W, H);
    if (layers) {
      for (let i = 0; i < 3; i++) {
        const img = layers[i][0];
        const width = i === 0 ? img.width : max(1150, round(W * 1.68));
        for (let x = 0; x < W; x += width) g.drawImage(img, x, 0, width, H);
      }
    }

    // Temple floor / stone bridge
    px(g, 0, GROUND, W, H - GROUND, '#231627');
    px(g, 0, GROUND, W, 8, '#8c4734');
    px(g, 0, GROUND, W, 3, '#e8904e');
    for (let sx = 0; sx < W; sx += 44) {
      px(g, sx, GROUND + 10, 42, 16, '#342230');
      px(g, sx + 18, GROUND + 30, 42, 16, '#2a1b2a');
    }

    // Grand Palace Doors
    drawGrandDoor(doorX, GROUND, doorOpenPct, t);

    // Crystal Altar
    drawAltar(altarX, GROUND, altarCrystals, t);

    // Energy beam from full altar to door
    if (altarCrystals >= 5 && (phase === 'doors' || phase === 'tease')) {
      g.save();
      g.globalAlpha = 0.65 + 0.25 * sin(t * 14);
      px(g, altarX + 20, GROUND - 46, doorX - altarX - 30, 6, '#ffe588');
      px(g, altarX + 20, GROUND - 44, doorX - altarX - 30, 2, '#ffffff');
      g.restore();
    }

    // Lina (or explosion crater after exploding!)
    const lx = round(linaStartX + (altarX - 58 - linaStartX) * heroProgress);
    if (phase === 'explode') {
      drawExplosionCloud(lx, GROUND, phaseT, t);
    } else {
      const linaMotion =
        phase === 'altar' && heroProgress < 0.98
          ? 'walk'
          : phase === 'altar' && altarCrystals < 5
            ? 'collect'
            : phase === 'shock'
              ? 'bump'
              : 'idle';
      const shockJitterX = phase === 'shock' ? round(sin(t * 58) * (3 + phaseT * 3)) : 0;
      const teaseHop = phase === 'tease' ? abs(round(sin(t * 8) * 6)) : 0;
      const shockLift = phase === 'shock' ? round(abs(sin(t * 24)) * 5) : 0;
      const sprite = hero(linaMotion, floor(t * 7) % 8, (t * 1000) % 3400 < 120);
      if (sprite) {
        px(g, lx - 18, GROUND - 1, 36, 3, '#100914b0');
        g.drawImage(sprite, lx - 42 + shockJitterX, GROUND - 68 - teaseHop - shockLift, 84, 72);
      }
      if (phase === 'tease') {
        drawPixelHeart(lx + 18, GROUND - 76 - round(sin(t * 5) * 5), '#ff78a8');
        drawPixelHeart(lx - 18, GROUND - 84 - round(cos(t * 4) * 5), '#ffb3cf');
      }
      if (phase === 'shock') {
        // Flashing panic red aura & shock marks before exploding!
        light(g, lx, GROUND - 36, 38 + phaseT * 18, '#ff3b3b', 0.35 + phaseT * 0.25);
        g.fillStyle = '#ffeb78';
        g.font = 'bold 14px "Kode Mono", monospace';
        g.textAlign = 'center';
        g.fillText('!?!', lx + shockJitterX, GROUND - 76 - shockLift);
      }
    }

    // Plot-twist Dede emerging from the open grand doors!
    if (phase === 'dede' || phase === 'shock' || phase === 'explode') {
      const dx = round(doorX - 10 * dedeXOffset);
      drawSiskoDede(dx, GROUND + 2, t);
      if (phase === 'dede' || phase === 'explode') {
        drawBubble(dx - 16, GROUND - 126, 'Ne oldu, beni beğenemedin mi şövalyemmm?', 'dede');
      }
    }

    // Lina / Scene speech bubbles
    if (phase === 'shock') {
      drawBubble(lx, GROUND - 114, 'HAYIIIIIRRR!!', 'panic');
    } else if (phase === 'tease') {
      drawBubble(lx + 12, GROUND - 110, 'Yaşasın! Prenses geliyor…', 'info');
    } else if (phase === 'altar') {
      drawBubble(altarX, GROUND - 92, `Sunak doluyor (${altarCrystals} / 5)`, 'info');
    } else if (phase === 'edit') {
      drawBubble(altarX, GROUND - 88, '5 kristali sunağa yerleştir!', 'info');
    }

    // Foreground bushes
    if (layers && layers[3]) {
      const fg = layers[3][0];
      const fw = max(1150, round(W * 1.68));
      for (let x = 0; x < W; x += fw) g.drawImage(fg, x, 0, fw, H);
    }

    // Ambient golden particles
    for (const p of particles) {
      const pxPos = round(((p[0] + t * 0.014) % 1) * W);
      const pyPos = round(((p[1] + t * 0.01) % 1) * H);
      px(g, pxPos, pyPos, 2, 2, '#ffde75');
    }

    // Bursts
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.life -= dt;
      if (b.life <= 0) {
        bursts.splice(i, 1);
        continue;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 90 * dt;
      g.save();
      g.globalAlpha = max(0, min(1, b.life / b.maxLife));
      px(g, round(b.x), round(b.y), b.size, b.size, b.color);
      g.restore();
    }

    g.restore();

    // Bright white-yellow explosion flash over canvas
    if (flashAlpha > 0.01) {
      g.fillStyle = `rgba(255, 245, 200, ${flashAlpha.toFixed(2)})`;
      g.fillRect(0, 0, W, H);
    }

    rafId = requestAnimationFrame(tick);
  }

  function start() {
    ensureOverlay();
    active = true;
    phase = 'edit';
    phaseT = 0;
    altarCrystals = 0;
    doorOpenPct = 0;
    dedeXOffset = 0;
    heroProgress = 0;
    bursts = [];
    program = [];
    lastT = 0;
    overlay.querySelector('#fin-controls').hidden = false;
    overlay.querySelector('#fin-victory').hidden = true;
    overlay.querySelector('#fin-bag-pill').textContent = '💎 Çanta: 5 / 5 Kristal';
    renderProgram();
    overlay.hidden = false;
    resizeCanvas();
    rafId = requestAnimationFrame(tick);
  }

  function close() {
    if (!active) return;
    active = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (overlay) overlay.hidden = true;
  }

  function returnToStart() {
    close();
    R.Tracker?.logout?.();
  }

  R.Finale = {
    start,
    close,
    get isOpen() {
      return active;
    },
  };
})(window.Robox);
