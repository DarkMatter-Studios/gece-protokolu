// Versiyon 1: 90 saniyelik akıcı piksel-art eğitim animasyonu + prosedürel Web Audio müzik ve ses efektleri
(function (R) {
  'use strict';

  const { hero, px, light, random, makeCanvas, getObjectSprite } = R.PixelArt;
  const { round, sin, cos, floor, min, max, abs } = Math;

  // Landscape katmanlarıyla birebir 308px yükseklik (1:1 piksel oranı, büzülme yok)
  const H = 308;
  const GROUND = 238;

  const SCENES = [
    {
      id: 'welcome',
      badge: 'GİRİŞ',
      title: 'Kızıl Ormana Hoş Geldin',
      subtitle: 'Kod bloklarıyla maceraya ilk adım',
      duration: 11,
      winter: 0,
      mood: 'forest',
      text:
        'Lina’yı yön tuşlarıyla değil, sırayla dizdiğin <b>kod bloklarıyla</b> yöneteceksin. Her ışıklı taş bir adımdır!',
      code: [
        { text: 'Başla', cls: 'blk-start', indent: 0 },
        { text: 'İleri git', cls: 'blk-act', indent: 0 },
        { text: 'Kristali topla', cls: 'blk-act', indent: 0 },
        { text: 'Zıpla', cls: 'blk-act', indent: 0 },
        { text: 'İleri git', cls: 'blk-act', indent: 0 },
      ],
    },
    {
      id: 'palette',
      badge: 'BLOKLAR & SEKMELER',
      title: 'Kod Blokları Nereden Seçilir?',
      subtitle: 'Hareket · Kararlar · Değerler sekmeleri',
      duration: 14,
      winter: 0,
      mood: 'forest',
      text:
        'Sağ panelde 3 sekme vardır: <b>Hareket</b> sekmesinden eylemleri, <b>Kararlar</b> sekmesinden <b>if / else / Tekrarla</b> bloklarını, <b>Değerler</b> sekmesinden <b>Isı / Çanta</b> parçalarını seçip <b>Programım</b> alanına sürükle veya dokunarak ekle!',
      code: [
        { text: '[Hareket]  → İleri git, Zıpla, Topla', cls: 'blk-act', indent: 0 },
        { text: '[Kararlar] → if, else if, else, Tekrarla', cls: 'blk-ctrl', indent: 0 },
        { text: '[Değerler] → Isı, Çanta, >, <, ==, 3, 5', cls: 'blk-cool', indent: 0 },
        { text: 'Programım  → Blokları Başla altına diz', cls: 'blk-start', indent: 0 },
        { text: '▶ Çalıştır → Lina kodunu adım adım uygular', cls: 'blk-loop', indent: 0 },
      ],
    },
    {
      id: 'if',
      badge: 'if (EĞER)',
      title: 'if — Koşul Doğruysa Çalışır',
      subtitle: 'Kararlar sekmesinden if bloğunu seç',
      duration: 14,
      winter: 0,
      mood: 'forest',
      text:
        '<b>Kararlar</b> sekmesindeki <b>if (eğer)</b> bloğu bir koşulu sorar. Cevap <b>Doğru</b> ise içindeki komut çalışır; <b>Yanlış</b> ise atlanır.',
      code: [
        { text: 'if (Önde diken var) {', cls: 'blk-ctrl', indent: 0 },
        { text: 'Zıpla', cls: 'blk-act', indent: 1 },
        { text: '}', cls: 'blk-ctrl-end', indent: 0 },
        { text: 'İleri git', cls: 'blk-act', indent: 0 },
      ],
    },
    {
      id: 'else',
      badge: 'if / else',
      title: 'else — Koşul Yanlışsa Devreye Girer',
      subtitle: 'Kararlar sekmesinden if altına else bağla',
      duration: 14,
      winter: 0,
      mood: 'forest',
      text:
        '<b>else (değilse)</b>, <b>if</b> koşulu yanlış çıktığında çalışır. Böylece yol boşsa yürür, diken varsa zıplarsın!',
      code: [
        { text: 'if (Önde diken var) {', cls: 'blk-ctrl', indent: 0 },
        { text: 'Zıpla', cls: 'blk-act', indent: 1 },
        { text: '} else {', cls: 'blk-ctrl', indent: 0 },
        { text: 'İleri git', cls: 'blk-act', indent: 1 },
        { text: '}', cls: 'blk-ctrl-end', indent: 0 },
      ],
    },
    {
      id: 'else_if',
      badge: 'else if',
      title: 'else if — İkiden Fazla Olasılık',
      subtitle: 'Değerler sekmesinden Isı, >, < ve sayı seç',
      duration: 15,
      winter: 1,
      mood: 'winter',
      text:
        'Üç veya daha fazla durum varsa <b>else if</b> kullanılır. <b>Değerler</b> sekmesinden koşul parçalarını yuvaya yerleştir; <b>ilk doğru dal</b> çalışır!',
      code: [
        { text: 'if (Isı > 7) {', cls: 'blk-ctrl', indent: 0 },
        { text: 'Soğut  (9 → 5)', cls: 'blk-cool', indent: 1 },
        { text: '} else if (Isı < 3) {', cls: 'blk-ctrl', indent: 0 },
        { text: 'Isıt   (2 → 5)', cls: 'blk-warm', indent: 1 },
        { text: '} else {', cls: 'blk-ctrl', indent: 0 },
        { text: 'İleri git', cls: 'blk-act', indent: 1 },
        { text: '}', cls: 'blk-ctrl-end', indent: 0 },
      ],
    },
    {
      id: 'for',
      badge: 'for / Tekrarla',
      title: 'for (Tekrarla) — Akıllı Döngü',
      subtitle: 'Kararlar sekmesinden Tekrarla bloğunu seç',
      duration: 13,
      winter: 0.3,
      mood: 'adventure',
      text:
        'Aynı kararları alt alta yazmak yerine <b>Kararlar</b> sekmesindeki <b>for / Tekrarla</b> bloğunu kullanırız. İçindeki blokları verdiğin tur sayısı kadar çalıştırır!',
      code: [
        { text: 'Tekrarla (4)  // for döngüsü', cls: 'blk-loop', indent: 0 },
        { text: 'if (Önde diken var) {', cls: 'blk-ctrl', indent: 1 },
        { text: 'Zıpla', cls: 'blk-act', indent: 2 },
        { text: '} else {', cls: 'blk-ctrl', indent: 1 },
        { text: 'İleri git', cls: 'blk-act', indent: 2 },
        { text: '}', cls: 'blk-ctrl-end', indent: 1 },
      ],
    },
    {
      id: 'finale',
      badge: 'HAZIRSIN!',
      title: 'Şafak Geçidine Yolculuk',
      subtitle: 'Tüm sekmeler ve komutlar elinin altında',
      duration: 11,
      winter: 0,
      mood: 'finale',
      text:
        'Artık blokları hangi sekmeden seçeceğini ve <b>if</b>, <b>else</b>, <b>else if</b>, <b>for (Tekrarla)</b> komutlarını biliyorsun. Şimdi Lina’ya yol göster!',
      code: [
        { text: 'Anahtarı topla', cls: 'blk-act', indent: 0 },
        { text: 'if (Anahtarım var) {', cls: 'blk-ctrl', indent: 0 },
        { text: 'Kapıyı aç', cls: 'blk-act', indent: 1 },
        { text: '}', cls: 'blk-ctrl-end', indent: 0 },
        { text: 'İleri git  →  Geçit!', cls: 'blk-start', indent: 0 },
      ],
    },
  ];

  const TOTAL_DURATION = SCENES.reduce((sum, s) => sum + s.duration, 0); // 90s
  const SCENE_STARTS = [];
  {
    let acc = 0;
    for (const s of SCENES) {
      SCENE_STARTS.push(acc);
      acc += s.duration;
    }
  }

  const $ = (id) => document.getElementById(id);

  // --- Easing Helpers ---
  const clamp01 = (v) => min(1, max(0, v));
  const easeInOut = (u) => {
    const t = clamp01(u);
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  };
  const easeOutCubic = (u) => 1 - Math.pow(1 - clamp01(u), 3);

  // --- Procedural Web Audio Chiptune / Ambient Forest Music & SFX ---
  let audioCtx = null;
  let masterGain = null;
  let musicEnabled = true;
  let musicTimer = 0;
  let musicStep = 0;
  let currentMood = 'forest';

  const NOTE_FREQ = {
    D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, Bb3: 233.08, C4: 261.63,
    D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, Bb4: 466.16, C5: 523.25,
    D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0,
  };

  const MELODIES = {
    forest: {
      bass: ['D3', null, 'D3', null, 'Bb3', null, 'Bb3', null, 'C4', null, 'C4', null, 'A3', null, 'A3', null],
      lead: ['A4', null, 'F4', 'G4', 'A4', null, 'D5', null, 'C5', null, 'A4', 'G4', 'F4', null, 'E4', null],
      arp:  ['D4', 'F4', 'A4', 'F4', 'Bb3', 'D4', 'F4', 'D4', 'C4', 'E4', 'G4', 'E4', 'A3', 'C4', 'E4', 'C4'],
    },
    winter: {
      bass: ['D3', null, null, null, 'G3', null, null, null, 'C4', null, null, null, 'A3', null, null, null],
      lead: ['D5', null, 'A4', null, 'Bb4', 'A4', 'G4', null, 'E5', null, 'C5', null, 'A4', null, 'E4', null],
      arp:  ['F4', 'A4', 'D5', 'A4', 'G4', 'Bb4', 'D5', 'Bb4', 'E4', 'G4', 'C5', 'G4', 'E4', 'A4', 'C5', 'A4'],
    },
    adventure: {
      bass: ['D3', 'D3', null, 'F3', 'G3', 'G3', null, 'Bb3', 'C4', 'C4', null, 'G3', 'A3', 'A3', 'C4', null],
      lead: ['D5', null, 'C5', 'D5', 'F5', null, 'D5', null, 'E5', 'D5', 'C5', 'G4', 'A4', null, 'A4', null],
      arp:  ['D4', 'A4', 'F4', 'A4', 'G4', 'D5', 'Bb4', 'D5', 'C4', 'G4', 'E4', 'G4', 'A3', 'E4', 'C4', 'E4'],
    },
    finale: {
      bass: ['F3', null, 'F3', null, 'C4', null, 'C4', null, 'G3', null, 'G3', null, 'A3', null, 'D3', null],
      lead: ['F5', null, 'E5', 'D5', 'C5', null, 'G4', 'A4', 'Bb4', 'C5', 'D5', 'E5', 'F5', null, 'A5', null],
      arp:  ['F4', 'A4', 'C5', 'A4', 'E4', 'G4', 'C5', 'G4', 'G4', 'Bb4', 'D5', 'Bb4', 'A4', 'D5', 'F5', 'D5'],
    },
  };

  function ensureAudio() {
    if (!musicEnabled) return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    try {
      if (!audioCtx) {
        audioCtx = new Ctx();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = 0.22;
        masterGain.connect(audioCtx.destination);
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch {
      return null;
    }
  }

  function playTone(freq, { type = 'triangle', dur = 0.22, vol = 0.14, delay = 0, slideTo = null } = {}) {
    if (!musicEnabled || !audioCtx || !masterGain || audioCtx.state !== 'running') return;
    try {
      const t = audioCtx.currentTime + delay;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      }
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(masterGain);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {}
  }

  function playSfx(kind) {
    if (!musicEnabled || !ensureAudio()) return;
    if (kind === 'jump') {
      playTone(310, { type: 'square', dur: 0.16, vol: 0.09, slideTo: 620 });
    } else if (kind === 'collect') {
      playTone(587.33, { type: 'triangle', dur: 0.12, vol: 0.15 });
      playTone(880, { type: 'triangle', dur: 0.18, vol: 0.15, delay: 0.07 });
    } else if (kind === 'cool') {
      playTone(980, { type: 'sine', dur: 0.28, vol: 0.13, slideTo: 420 });
      playTone(740, { type: 'triangle', dur: 0.22, vol: 0.09, delay: 0.06, slideTo: 360 });
    } else if (kind === 'warm') {
      playTone(320, { type: 'triangle', dur: 0.26, vol: 0.14, slideTo: 660 });
      playTone(480, { type: 'sine', dur: 0.22, vol: 0.1, delay: 0.06, slideTo: 820 });
    } else if (kind === 'bad') {
      playTone(210, { type: 'sawtooth', dur: 0.18, vol: 0.07, slideTo: 155 });
    } else if (kind === 'good') {
      playTone(523.25, { type: 'triangle', dur: 0.11, vol: 0.1 });
      playTone(659.25, { type: 'triangle', dur: 0.15, vol: 0.11, delay: 0.06 });
    } else if (kind === 'portal') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        playTone(f, { type: 'triangle', dur: 0.26, vol: 0.14, delay: i * 0.08 });
      });
    }
  }

  function startMusicLoop() {
    stopMusicLoop();
    if (!musicEnabled) return;
    ensureAudio();
    musicTimer = setInterval(() => {
      if (!active || paused || isPortrait() || !musicEnabled) return;
      if (!audioCtx || audioCtx.state !== 'running') return;
      const m = MELODIES[currentMood] || MELODIES.forest;
      const i = musicStep % 16;
      const bNote = m.bass[i];
      const lNote = m.lead[i];
      const aNote = m.arp[i];

      if (bNote && NOTE_FREQ[bNote]) {
        playTone(NOTE_FREQ[bNote], { type: 'triangle', dur: 0.34, vol: 0.13 });
      }
      if (aNote && NOTE_FREQ[aNote]) {
        playTone(NOTE_FREQ[aNote], {
          type: currentMood === 'winter' ? 'sine' : 'triangle',
          dur: 0.18,
          vol: 0.065,
        });
      }
      if (lNote && NOTE_FREQ[lNote]) {
        playTone(NOTE_FREQ[lNote], {
          type: currentMood === 'winter' ? 'sine' : 'square',
          dur: 0.24,
          vol: currentMood === 'winter' ? 0.11 : 0.055,
        });
      }
      musicStep++;
    }, 260); // ~115 BPM 8th-note gentle groove
  }

  function stopMusicLoop() {
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = 0;
    }
  }

  function updateMusicButton() {
    const btn = $('btn-intro-music');
    if (btn) {
      btn.textContent = musicEnabled ? '🔊 Müzik' : '🔇 Sessiz';
      btn.setAttribute('aria-pressed', String(musicEnabled));
    }
  }

  // --- Visual State & FX ---
  let active = false;
  let paused = false;
  let elapsed = 0;
  let lastFrameTime = 0;
  let rafId = 0;
  let currentSceneIdx = -1;
  let lastHighlightSig = '';
  let lastCueKey = '';
  let onCompleteCb = null;

  let canvas = null;
  let g = null;
  let W = 560;
  let layers = null;
  let bridge = null;
  let ambParticles = null;
  let fxBursts = [];
  let smoothWinter = 0;
  let smoothCam = 0;

  function spawnBurst(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = 22 + Math.random() * 54;
      fxBursts.push({
        x,
        y,
        vx: cos(ang) * spd,
        vy: sin(ang) * spd - 22,
        life: 0.55 + Math.random() * 0.35,
        maxLife: 0.9,
        color,
        size: Math.random() < 0.45 ? 3 : 2,
      });
    }
  }

  function triggerCue(key, sfx, burstX, burstY, burstColor) {
    if (key === lastCueKey) return;
    lastCueKey = key;
    if (sfx) playSfx(sfx);
    if (burstColor && Number.isFinite(burstX)) {
      spawnBurst(burstX, burstY, burstColor, 16);
    }
  }

  function buildIntroBridge() {
    const w = 960;
    const c = makeCanvas(w, 70);
    const b = c.getContext('2d');
    const rng = random(32);
    const p = (x, y, a, h, col) => px(b, x, y, a, h, col);
    p(0, 0, w, 70, '#160c19');
    for (let x = 0; x < w; x += 48) {
      for (let y = 4; y < 70; y += 14) {
        const shift = (y % 4) * 12;
        const tone = ['#30202a', '#261827', '#3c2429', '#35202b'][floor(rng() * 4)];
        for (const sx of [x + shift, x + shift - w]) {
          p(sx + 1, y, 46, 12, tone);
          p(sx + 2, y, 44, 1, '#58302e');
          p(sx + 2, y + 1, 2, 10, '#42292d');
        }
      }
      if (x % 96 === 0) {
        p(x, 11, 15, 60, '#100c16');
        p(x + 2, 12, 11, 48, '#31202b');
        p(x + 2, 15, 2, 48, '#5f3632');
        p(x - 1, 11, 17, 7, '#120c17');
        p(x, 12, 15, 2, '#805042');
        p(x + 5, 19, 5, 5, '#ab5931');
        p(x + 6, 19, 3, 3, '#f89c44');
      }
      p(x, 0, 47, 11, '#170f19');
      p(x + 1, 1, 46, 6, '#834033');
      p(x + 1, 1, 46, 2, '#e58548');
      p(x + 2, 7, 44, 2, '#4b2223');
    }
    return c;
  }

  function ensureAssets() {
    if (!layers && R.makeLandscape) layers = R.makeLandscape();
    if (!bridge) bridge = buildIntroBridge();
    if (!ambParticles) {
      const rng = random(715);
      ambParticles = Array.from({ length: 85 }, () => [rng(), rng(), rng(), rng()]);
    }
  }

  function formatTime(sec) {
    const s = max(0, min(TOTAL_DURATION, floor(sec)));
    return floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  function getSceneAt(t) {
    for (let i = SCENES.length - 1; i >= 0; i--) {
      if (t >= SCENE_STARTS[i]) {
        return { index: i, scene: SCENES[i], local: t - SCENE_STARTS[i] };
      }
    }
    return { index: 0, scene: SCENES[0], local: 0 };
  }

  // Exact 1:1 pixel ratio matching rendered CSS size -> NEVER squishes or stretches on PC or Mobile!
  function resizeCanvas() {
    if (!canvas || !g) return;
    const cw = canvas.clientWidth || 640;
    const ch = canvas.clientHeight || 360;
    const nextW = max(240, min(1400, round((H * cw) / max(1, ch))));
    if (canvas.width !== nextW || canvas.height !== H) {
      W = nextW;
      canvas.width = W;
      canvas.height = H;
    } else {
      W = nextW;
    }
    g.imageSmoothingEnabled = false;
  }

  function renderScenePanel(idx) {
    const sc = SCENES[idx];
    if (!sc) return;
    currentMood = sc.mood || 'forest';
    lastCueKey = '';

    $('intro-scene-badge').textContent = `SAHNE ${idx + 1} / ${SCENES.length} · ${sc.badge}`;
    $('intro-title').textContent = sc.title;
    const subEl = $('intro-subtitle');
    if (subEl) subEl.textContent = sc.subtitle || '';
    $('intro-desc').innerHTML = sc.text;

    const codeEl = $('intro-code');
    codeEl.innerHTML = sc.code
      .map(
        (line, i) =>
          `<div class="intro-line ${line.cls}" data-line="${i}" style="--ind:${line.indent}">` +
          `<span class="intro-ln">${i + 1}</span>` +
          `<span class="intro-txt">${line.text}</span>` +
          `</div>`
      )
      .join('');
    lastHighlightSig = '';

    const summaryEl = $('intro-summary-chips');
    if (summaryEl) summaryEl.hidden = sc.id !== 'finale';

    const nextBtn = $('btn-intro-next');
    if (nextBtn) {
      nextBtn.textContent = idx === SCENES.length - 1 ? 'Oyuna Başla ▶' : 'Sonraki ▶';
    }
  }

  function setCodeHighlights(goodLines, badLines) {
    const sig = goodLines.join(',') + '|' + badLines.join(',');
    if (sig === lastHighlightSig) return;
    lastHighlightSig = sig;
    const codeEl = $('intro-code');
    if (!codeEl) return;
    codeEl.querySelectorAll('.intro-line').forEach((el) => {
      const idx = Number(el.dataset.line);
      el.classList.toggle('is-good', goodLines.includes(idx));
      el.classList.toggle('is-bad', badLines.includes(idx));
    });
  }

  function updateProgressUI(t, sceneIdx) {
    const timerEl = $('intro-timer');
    if (timerEl) timerEl.textContent = `${formatTime(t)} / ${formatTime(TOTAL_DURATION)}`;

    document.querySelectorAll('.intro-seg').forEach((seg, i) => {
      const fill = seg.querySelector('i');
      if (!fill) return;
      let pct = 0;
      if (i < sceneIdx) pct = 100;
      else if (i === sceneIdx) {
        pct = min(100, max(0, ((t - SCENE_STARTS[i]) / SCENES[i].duration) * 100));
      }
      fill.style.width = pct.toFixed(1) + '%';
      seg.classList.toggle('active', i === sceneIdx);
      seg.classList.toggle('done', i < sceneIdx);
    });
  }

  function drawLayer(idx, scrollX, winterBlend) {
    if (!layers || !layers[idx]) return;
    const [dayImg, nightImg] = layers[idx];
    const width = idx === 0 ? dayImg.width : max(1150, min(2500, round(W * 1.68)));
    const dx = round(width * 0.232 - W * 0.47 + (scrollX * width) / dayImg.width);
    const start = -(((dx % width) + width) % width);
    for (let x = start; x < W; x += width) {
      if (winterBlend < 1) g.drawImage(dayImg, x, 0, width, H);
      if (winterBlend > 0.01 && nightImg) {
        g.save();
        g.globalAlpha = winterBlend;
        g.drawImage(nightImg, x, 0, width, H);
        g.restore();
      }
    }
  }

  function diamond(x, y, r, outer, inner) {
    for (let j = -r; j <= r; j++) {
      const d = r - abs(j);
      px(g, x - d, y + j, 2 * d + 1, 1, outer);
      if (d >= 2) px(g, x - d + 2, y + j, 2 * d - 3, 1, inner);
    }
  }

  function drawHangingLamp(x, y, t) {
    px(g, x - 1, 0, 2, y, '#29111a');
    for (let k = 5; k < y; k += 8) px(g, x - 2, k, 4, 2, '#41161b');
    px(g, x - 4, y - 6, 8, 7, '#170e1b');
    px(g, x - 8, y - 3, 16, 4, '#240f19');
    px(g, x - 11, y, 22, 3, '#160d15');
    px(g, x - 8, y + 3, 16, 21, '#260d16');
    px(g, x - 6, y + 3, 12, 18, '#ff5516');
    px(g, x - 4, y + 5, 8, 14, '#ffb627');
    px(g, x - 2, y + 6, 4, 12, '#fff3a3');
    for (let i = 0; i < 3; i++) px(g, x - 7, y + 4 + i * 7, 14, 1, '#ab321a');
    px(g, x - 5, y + 23, 10, 3, '#8f2a21');
    px(g, x - 2, y + 26, 4, 9, '#a1221b');
    light(g, x, y + 12, 56, '#ff4d09', 0.45 + 0.06 * sin(t * 5));
    light(g, x, y + 12, 20, '#ff841b', 0.68);
  }

  function drawDeck(camPx, cell, winterBlend, t) {
    const offset = round(camPx);
    const stride = max(56, round(cell));
    // Bridge railings & posts (matching renderer.js deck)
    for (let x = -(((offset % stride) + stride) % stride) - stride; x < W + stride; x += stride) {
      const y = GROUND - 28;
      px(g, x, y, stride + 1, 4, '#230f1b');
      px(g, x, y, stride + 1, 1, '#9c442a');
      px(g, x, y + 17, stride + 1, 3, '#240e19');
      px(g, x, y + 17, stride + 1, 1, '#693026');
      for (let j = 0; j < 5; j++) {
        px(g, x + round((stride * j) / 5), y + 4, 2, 22, '#24111c');
        px(g, x + round((stride * j) / 5), y + 5, 1, 10, '#583021');
      }
      px(g, x - 4, y - 4, 9, 32, '#1b0e18');
      px(g, x - 3, y - 2, 2, 29, '#652f25');
      px(g, x - 6, y - 6, 13, 4, '#160e18');
      px(g, x - 5, y - 6, 11, 1, '#a95128');
      px(g, x - 3, y - 10, 7, 4, '#351722');
      if (winterBlend > 0.01) {
        g.save();
        g.globalAlpha = winterBlend;
        px(g, x, y - 2, stride + 1, 3, '#a4c7e4');
        px(g, x, y - 3, stride + 1, 1, '#f0fbff');
        px(g, x - 5, y - 11, 11, 3, '#def1ff');
        g.restore();
      }
      px(g, x - 1, y - 11, 3, 1, '#fe9a3a');
    }

    // Stone bridge masonry
    if (bridge) {
      const bw = bridge.width;
      const start = -(((offset % bw) + bw) % bw);
      for (let x = start; x < W; x += bw) {
        g.drawImage(bridge, round(x), GROUND);
      }
    }

    // Autumn leaf mounds on bridge edge
    const leaf = ['#480916', '#6f1016', '#a41616', '#d83015', '#fc601d'];
    const first = floor(offset / 64);
    for (let k = first; k <= first + W / 64 + 1; k++) {
      const rng = random(k * 4989);
      for (let i = 0; i < 42; i++) {
        const lx = k * 64 + floor(rng() * 64);
        const mound = 1 + Math.pow((sin(lx * 0.081) + 1) / 2, 3) * 10;
        const ly = GROUND + 2 - rng() * mound + (rng() < 0.1 ? 8 : 0);
        px(g, lx - offset, round(ly), 2 + floor(rng() * 3), 2, leaf[floor(rng() * 5)]);
      }
    }

    // Winter snow blanket on bridge
    if (winterBlend > 0.01) {
      g.save();
      g.globalAlpha = winterBlend;
      px(g, 0, GROUND - 4, W, 12, '#799bc2');
      px(g, 0, GROUND - 4, W, 9, '#c7dff4');
      for (let i = floor(offset / 4); i <= (offset + W) / 4; i++) {
        const sx = i * 4 - offset;
        const drift = round(3 + 2 * sin(i * 0.46) + 2 * cos(i * 0.24));
        px(g, sx, GROUND - 5 - drift, 5, 7 + drift, '#dceeff');
        px(g, sx, GROUND - 5 - drift, 5, 3, '#f6fdff');
        if (i % 9 === 0) px(g, sx, GROUND + 6, 2, 6 + drift, '#8fbce5');
      }
      g.restore();
    }

    // Hanging pixel lanterns
    for (const f of [0.14, 0.56, 0.88]) {
      const lx = round(W * f);
      drawHangingLamp(lx, 62 + round(10 * sin(f * 12)), t);
    }
  }

  function drawCrystal(x, y, t) {
    const cy = y - 38 + round(3 * sin(t * 4));
    light(g, x, cy, 42, '#ff8c07', 0.65 + 0.12 * sin(t * 6));
    for (let j = -17; j <= 17; j++) {
      const w = round((17 - abs(j)) * 0.68);
      px(g, x - w - 1, cy + j, 2 * w + 3, 1, '#8e381b');
      px(g, x - w, cy + j, 2 * w + 1, 1, '#fffda1');
      if (w > 1) {
        px(g, x - w + 1, cy + j, w, 1, j < 0 ? '#fff498' : '#ffb018');
        px(g, x + 1, cy + j, w - 1, 1, j < 0 ? '#ffb109' : '#f6690e');
        px(g, x - 1, cy + j, 3, 1, '#fff9cc');
      }
    }
    px(g, x - 10, cy, 21, 1, '#ffeb6e');
    for (let i = 0; i < 3; i++) {
      const dx = x + round(cos(i * 49 + t * 2) * 18);
      const dy = cy + round(18 * sin(i * 82 + t * 2));
      px(g, dx - 2, dy, 5, 1, '#fff599');
      px(g, dx, dy - 3, 1, 7, '#fffbc0');
    }
  }

  function drawPortal(x, y, t) {
    const py = y - 56;
    const pulse = 0.6 + 0.12 * cos(t * 4);
    light(g, x, py + 18, 86, '#18e6c5', pulse * 0.54);
    const colors = [
      '#150e1c', '#432533', '#9e5434', '#ffba58', '#552431', '#231627',
      '#503035', '#854b36', '#d38743', '#251826', '#2d4e48', '#79ffe0', '#c8ffda',
    ];
    for (let j = -34; j <= 0; j++) {
      for (let d = 34; d >= 22; d--) {
        if (-j > d) continue;
        const w = round(Math.sqrt(d * d - j * j));
        px(g, x - w, py + j, 2 * w + 1, 1, colors[34 - d]);
      }
    }
    for (let j = -21; j <= 56; j++) {
      const w = j < 0 ? round(Math.sqrt(21 * 21 - j * j)) : 21;
      px(g, x - w, py + j, w * 2 + 1, 1, '#043b48');
      if (w > 1) px(g, x - w + 1, py + j, w * 2 - 1, 1, '#096363');
      if (w > 4) px(g, x - w + 4, py + j, w * 2 - 7, 1, '#102e40');
      if (w > 8) px(g, x - w + 8, py + j, w * 2 - 15, 1, '#101f31');
    }
    for (const side of [-1, 1]) {
      const pillar = x + side * 28;
      colors.forEach((c, k) => px(g, x + side * (34 - k), py, 1, 56, c));
      for (const h of [0, 4, 45, 52]) {
        px(g, pillar - 9, py + h - 1, 19, 6, '#140d17');
        px(g, pillar - 8, py + h, 17, 3, '#895039');
        px(g, pillar - 8, py + h, 17, 1, '#edb05a');
      }
      diamond(pillar, py + 22, 5, '#190f1b', '#ac5633');
      diamond(pillar, py + 22, 2, '#91fbcc', '#fff9aa');
    }
    for (let i = 0; i < 20; i++) {
      const h = (i * 41 + t * 23) % 60;
      px(g, x + round(sin(i * 85) * 18), y - round(h), i % 3 === 0 ? 2 : 1, i % 4 === 0 ? 5 : 2, '#68ffdd9c');
    }
    diamond(x, py - 28, 9, '#130f1e', '#ae6833');
    diamond(x, py - 28, 5, '#ffce6c', '#173543');
    diamond(x, py - 28, 2, '#49ffdb', '#fff4a0');
    px(g, x - 24, y - 2, 49, 3, '#a0ffe6');
  }

  function drawHeatTile(x, y, val) {
    const color = val > 7 ? '#ff8048' : val < 3 ? '#72d8ff' : '#82f6ae';
    px(g, x - 15, y - 43, 30, 39, '#1b1523');
    px(g, x - 13, y - 41, 26, 30, color);
    px(g, x - 11, y - 39, 22, 26, '#201c2a');
    px(g, x - 9, y - 6, 18, 3, color);
    g.fillStyle = color;
    g.font = 'bold 20px "Kode Mono", monospace';
    g.textAlign = 'center';
    g.fillText(String(val), x, y - 18);
    light(g, x, y - 20, 36, color, 0.2);
  }

  function drawBubble(x, y, text, tone) {
    if (!text) return;
    g.font = 'bold 11px "Kode Mono", monospace';
    const tw = g.measureText(text).width;
    const bw = round(tw + 20);
    const bh = 24;
    const bx = min(W - bw - 10, max(10, round(x - bw / 2)));
    const by = max(14, round(y));
    const border = tone === 'good' ? '#6be6a2' : tone === 'bad' ? '#f07178' : '#f3b567';
    const bg = tone === 'good' ? '#123328' : tone === 'bad' ? '#3d1520' : '#231730';
    // Drop shadow
    px(g, bx + 2, by + 3, bw, bh, 'rgba(8,4,14,0.65)');
    px(g, bx - 2, by - 2, bw + 4, bh + 4, border);
    px(g, bx, by, bw, bh, bg);
    // Pointer triangle
    const tipX = min(bx + bw - 10, max(bx + 10, round(x)));
    px(g, tipX - 3, by + bh, 6, 3, bg);
    px(g, tipX - 2, by + bh + 3, 4, 2, border);
    g.fillStyle = '#fff6e4';
    g.textAlign = 'center';
    g.fillText(text, bx + bw / 2, by + 16);
  }

  function drawSceneBanner(sc, localT) {
    if (localT > 2.4) return;
    const alpha = localT < 0.35 ? localT / 0.35 : localT > 1.8 ? (2.4 - localT) / 0.6 : 1;
    g.save();
    g.globalAlpha = clamp01(alpha);
    const label = sc.badge + ' · ' + sc.title;
    g.font = 'bold 12px "Kode Mono", monospace';
    const tw = g.measureText(label).width;
    const bw = round(tw + 26);
    const bx = round((W - bw) / 2);
    const by = 14 + round((1 - easeOutCubic(min(1, localT / 0.4))) * -10);
    px(g, bx - 2, by - 2, bw + 4, 28, '#a86b44');
    px(g, bx, by, bw, 24, '#21152c');
    g.fillStyle = '#ffd588';
    g.textAlign = 'center';
    g.fillText(label, W / 2, by + 16);
    g.restore();
  }

  function drawPaletteDemo(localT) {
    // Interactive visual overlay inside canvas showing the 3 tabs + Programım + Çalıştır
    const boxW = min(W - 28, 330);
    const boxH = 148;
    const bx = round((W - boxW) / 2);
    const by = 44;

    // Determine which tab is currently demonstrated
    const activeTab = localT < 4.5 ? 0 : localT < 9.0 ? 1 : 2;
    const showRun = localT >= 11.8;

    // Panel backdrop
    px(g, bx + 3, by + 4, boxW, boxH, 'rgba(8,4,14,0.72)');
    px(g, bx - 2, by - 2, boxW + 4, boxH + 4, '#a86b44');
    px(g, bx, by, boxW, boxH, '#1d152a');

    // 3 Tabs header: Hareket | Kararlar | Değerler
    const tabs = ['Hareket', 'Kararlar', 'Değerler'];
    const tabW = round((boxW - 16) / 3);
    tabs.forEach((label, i) => {
      const tx = bx + 6 + i * (tabW + 2);
      const ty = by + 6;
      const isAct = i === activeTab;
      px(g, tx, ty, tabW, 22, isAct ? '#4e323c' : '#281f38');
      px(g, tx, ty, tabW, 2, isAct ? '#ffd588' : '#564770');
      px(g, tx, ty + 20, tabW, 2, isAct ? '#cf8b50' : '#140e1f');
      g.fillStyle = isAct ? '#ffd588' : '#b8a9ce';
      g.font = 'bold 10px "Kode Mono", monospace';
      g.textAlign = 'center';
      g.fillText(label, tx + tabW / 2, ty + 14);
    });

    // Palette blocks for active tab
    const tabItems = [
      [
        { txt: 'İleri git', bg: '#2b4d44', bd: '#6be6a2' },
        { txt: 'Zıpla', bg: '#2b4d44', bd: '#6be6a2' },
        { txt: 'Topla', bg: '#2b4d44', bd: '#6be6a2' },
      ],
      [
        { txt: 'if', bg: '#4e293c', bd: '#e07a9f' },
        { txt: 'else if', bg: '#4e293c', bd: '#e07a9f' },
        { txt: 'Tekrarla', bg: '#3e2b59', bd: '#b78cff' },
      ],
      [
        { txt: 'Isı', bg: '#1e3a56', bd: '#72d8ff' },
        { txt: '>  <  ==', bg: '#453322', bd: '#ffd588' },
        { txt: '3   5   7', bg: '#264234', bd: '#82f6ae' },
      ],
    ][activeTab];

    const itemW = round((boxW - 22) / 3);
    tabItems.forEach((it, i) => {
      const ix = bx + 7 + i * (itemW + 4);
      const iy = by + 35;
      px(g, ix - 1, iy - 1, itemW + 2, 24, it.bd);
      px(g, ix, iy, itemW, 22, it.bg);
      g.fillStyle = '#fff5e1';
      g.font = 'bold 10px "Kode Mono", monospace';
      g.textAlign = 'center';
      g.fillText(it.txt, ix + itemW / 2, iy + 14);
    });

    // Divider arrow ("Sürükle veya dokun ↓")
    g.fillStyle = '#ffd588';
    g.font = 'bold 9px "Kode Mono", monospace';
    g.textAlign = 'center';
    g.fillText('▼ Sürükle veya dokunarak Programım alanına ekle ▼', bx + boxW / 2, by + 72);

    // Programım drop area
    const pxX = bx + 8;
    const pxY = by + 78;
    const pxW = boxW - 16;
    px(g, pxX, pxY, pxW, 42, '#130e1e');
    px(g, pxX, pxY, pxW, 2, '#5c4b73');

    const progText =
      activeTab === 0
        ? 'Başla  →  [ İleri git ]  [ Zıpla ]'
        : activeTab === 1
          ? 'Başla  →  [ if (...) { Zıpla } ]'
          : 'Başla  →  [ if ( Isı > 5 ) { Zıpla } ]';
    g.fillStyle = '#9ef7c8';
    g.font = 'bold 10px "Kode Mono", monospace';
    g.textAlign = 'center';
    g.fillText(progText, pxX + pxW / 2, pxY + 25);

    // Bottom Çalıştır button preview
    const runW = 112;
    const runX = bx + boxW - runW - 8;
    const runY = by + boxH - 24;
    px(g, runX - 1, runY - 1, runW + 2, 20, showRun ? '#a8ffcf' : '#2d8f65');
    px(g, runX, runY, runW, 18, showRun ? '#6be6a2' : '#26664b');
    g.fillStyle = showRun ? '#102d29' : '#d5ffea';
    g.font = 'bold 10px "Kode Mono", monospace';
    g.textAlign = 'center';
    g.fillText('▶ Çalıştır', runX + runW / 2, runY + 12);

    // Animated golden pointer showing selection
    const pPhase = (localT % 4.5) / 4.5;
    const startX = bx + 6 + activeTab * (tabW + 2) + tabW / 2;
    const startY = by + 46;
    const endX = showRun ? runX + runW / 2 : bx + boxW / 2;
    const endY = showRun ? runY + 9 : pxY + 20;
    const u = easeInOut(min(1, pPhase * 1.4));
    const curX = round(startX + (endX - startX) * u);
    const curY = round(startY + (endY - startY) * u);
    light(g, curX, curY, 16, '#ffd588', 0.45);
    px(g, curX - 3, curY - 3, 7, 7, '#1a1020');
    px(g, curX - 2, curY - 2, 5, 5, '#ffd588');
  }

  function drawSceneCanvas(sceneIdx, localT, nowSec, dt) {
    ensureAssets();
    resizeCanvas();

    const sc = SCENES[sceneIdx];
    const targetWinter = sc.winter || 0;
    smoothWinter += (targetWinter - smoothWinter) * min(1, dt * 2.8);

    const slotCount = 5;
    const usableW = min(W - 60, 440);
    const leftPad = round((W - usableW) / 2);
    const slotStep = round(usableW / (slotCount - 1));
    const slotX = (idx) => leftPad + round(idx * slotStep);

    let heroSlot = 0;
    let heroLift = 0;
    let heroMotion = 'idle';
    let bubble = '';
    let bubbleTone = 'info';
    let goodLines = [];
    let badLines = [];

    const objs = [];
    const heatTiles = [];

    if (sc.id === 'welcome') {
      objs.push({ type: 'spike', slot: 2 });
      if (localT < 6.1) objs.push({ type: 'crystal', slot: 1 });

      if (localT < 2.2) {
        heroSlot = 0;
        heroMotion = 'idle';
        goodLines = [0];
        bubble = 'Kod blokları hazırlanıyor…';
      } else if (localT < 4.8) {
        const u = easeInOut((localT - 2.2) / 2.6);
        heroSlot = u;
        heroMotion = 'walk';
        goodLines = [1];
        bubble = 'İleri git → 1 taş';
        bubbleTone = 'good';
      } else if (localT < 7.0) {
        heroSlot = 1;
        heroMotion = 'collect';
        goodLines = [2];
        bubble = 'Kristal toplandı! (+1)';
        bubbleTone = 'good';
        if (localT >= 5.6) triggerCue('w-crystal', 'collect', slotX(1), GROUND - 20, '#62f5d8');
      } else if (localT < 10.0) {
        const u = easeInOut((localT - 7.0) / 3.0);
        heroSlot = 1 + u * 2;
        heroLift = sin(u * Math.PI) * 44;
        heroMotion = 'jump';
        goodLines = [3];
        bubble = 'Zıpla → Engeli aş!';
        bubbleTone = 'good';
        triggerCue('w-jump', 'jump', slotX(1), GROUND - 4, '#f3b567');
      } else {
        const u = easeInOut((localT - 8.6) / 2.0);
        heroSlot = 3 + u;
        heroMotion = u < 0.98 ? 'walk' : 'idle';
        goodLines = [4];
        bubble = 'Hedefe ulaşıldı!';
        bubbleTone = 'good';
      }
    } else if (sc.id === 'palette') {
      heroSlot = 2;
      heroMotion = 'idle';
      if (localT < 4.5) {
        goodLines = [0, 3];
        bubble = 'Hareket sekmesi → Eylem blokları';
        bubbleTone = 'good';
      } else if (localT < 9.0) {
        goodLines = [1, 3];
        bubble = 'Kararlar sekmesi → if / else / Tekrarla';
        bubbleTone = 'good';
        triggerCue('pal-tab2', 'good');
      } else if (localT < 11.8) {
        goodLines = [2, 3];
        bubble = 'Değerler sekmesi → Isı, Çanta, >, <';
        bubbleTone = 'good';
        triggerCue('pal-tab3', 'good');
      } else {
        goodLines = [4];
        bubble = 'Hazır! Çalıştır ile kodu dene!';
        bubbleTone = 'good';
        triggerCue('pal-run', 'collect');
      }
    } else if (sc.id === 'if') {
      objs.push({ type: 'spike', slot: 2 });
      if (localT < 3.4) {
        heroSlot = 0;
        heroMotion = 'idle';
        badLines = [0];
        bubble = 'Önde diken var? → YANLIŞ (atla)';
        bubbleTone = 'bad';
        if (localT > 0.8) triggerCue('if-false', 'bad');
      } else if (localT < 6.0) {
        const u = easeInOut((localT - 3.4) / 2.6);
        heroSlot = u;
        heroMotion = 'walk';
        goodLines = [3];
        bubble = 'İleri git';
        bubbleTone = 'good';
      } else if (localT < 8.8) {
        heroSlot = 1;
        heroMotion = 'idle';
        goodLines = [0];
        bubble = 'Önde diken var? → DOĞRU!';
        bubbleTone = 'good';
        triggerCue('if-true', 'good', slotX(1), GROUND - 40, '#6be6a2');
      } else if (localT < 12.0) {
        const u = easeInOut((localT - 8.8) / 3.2);
        heroSlot = 1 + u * 2;
        heroLift = sin(u * Math.PI) * 46;
        heroMotion = 'jump';
        goodLines = [0, 1];
        bubble = 'if çalıştı → Zıpla!';
        bubbleTone = 'good';
        triggerCue('if-jump', 'jump', slotX(1), GROUND - 4, '#6be6a2');
      } else {
        const u = easeInOut((localT - 12.0) / 2.4);
        heroSlot = 3 + u;
        heroMotion = u < 0.98 ? 'walk' : 'idle';
        goodLines = [3];
        bubble = 'Yola devam!';
        bubbleTone = 'good';
      }
    } else if (sc.id === 'else') {
      objs.push({ type: 'spike', slot: 2 });
      if (localT < 2.2) {
        heroSlot = 0;
        badLines = [0];
        goodLines = [2];
        bubble = 'Diken yok → else seçildi!';
        bubbleTone = 'info';
      } else if (localT < 5.0) {
        const u = easeInOut((localT - 2.2) / 2.8);
        heroSlot = u;
        heroMotion = 'walk';
        goodLines = [2, 3];
        bubble = 'else → İleri git';
        bubbleTone = 'good';
      } else if (localT < 7.4) {
        heroSlot = 1;
        goodLines = [0];
        bubble = 'Önde diken var! → if seçildi';
        bubbleTone = 'good';
        triggerCue('el-if', 'good');
      } else if (localT < 10.8) {
        const u = easeInOut((localT - 7.4) / 3.4);
        heroSlot = 1 + u * 2;
        heroLift = sin(u * Math.PI) * 46;
        heroMotion = 'jump';
        goodLines = [0, 1];
        bubble = 'if → Zıpla!';
        bubbleTone = 'good';
        triggerCue('el-jump', 'jump', slotX(1), GROUND - 4, '#f3b567');
      } else if (localT < 12.8) {
        heroSlot = 3;
        badLines = [0];
        goodLines = [2];
        bubble = 'Diken yok → else seçildi!';
        bubbleTone = 'info';
      } else {
        const u = easeInOut((localT - 12.8) / 2.6);
        heroSlot = 3 + u;
        heroMotion = u < 0.98 ? 'walk' : 'idle';
        goodLines = [2, 3];
        bubble = 'else → İleri git';
        bubbleTone = 'good';
      }
    } else if (sc.id === 'else_if') {
      const h1 = localT >= 4.0 ? 5 : 9;
      const h2 = localT >= 10.3 ? 5 : 2;
      heatTiles.push({ slot: 1, val: h1 }, { slot: 2, val: h2 }, { slot: 3, val: 5 });

      if (localT < 2.2) {
        heroSlot = 0;
        goodLines = [0];
        bubble = 'Isı (9) > 7 → DOĞRU!';
        bubbleTone = 'good';
      } else if (localT < 4.9) {
        heroSlot = 0;
        heroMotion = 'collect';
        goodLines = [0, 1];
        bubble = 'Soğut çalıştı! (9 → 5)';
        bubbleTone = 'good';
        if (localT >= 3.8) triggerCue('ei-cool', 'cool', slotX(1), GROUND - 16, '#58c8ff');
      } else if (localT < 6.8) {
        const u = easeInOut((localT - 4.9) / 1.9);
        heroSlot = u;
        heroMotion = 'walk';
        goodLines = [4, 5];
        bubble = 'Taş güvenli → İleri git';
        bubbleTone = 'good';
      } else if (localT < 8.9) {
        heroSlot = 1;
        badLines = [0];
        goodLines = [2];
        bubble = 'Isı (2) < 3 → else if DOĞRU!';
        bubbleTone = 'good';
      } else if (localT < 11.4) {
        heroSlot = 1;
        heroMotion = 'collect';
        goodLines = [2, 3];
        bubble = 'Isıt çalıştı! (2 → 5)';
        bubbleTone = 'good';
        if (localT >= 10.1) triggerCue('ei-warm', 'warm', slotX(2), GROUND - 16, '#ff8e53');
      } else if (localT < 13.4) {
        const u = easeInOut((localT - 11.4) / 2.0);
        heroSlot = 1 + u;
        heroMotion = 'walk';
        goodLines = [4, 5];
        bubble = 'İleri git';
        bubbleTone = 'good';
      } else {
        const u = easeInOut((localT - 13.4) / 2.6);
        heroSlot = 2 + u;
        heroMotion = u < 0.98 ? 'walk' : 'idle';
        badLines = [0, 2];
        goodLines = [4, 5];
        bubble = 'Isı = 5 → else (İleri git)';
        bubbleTone = 'good';
      }
    } else if (sc.id === 'for') {
      objs.push({ type: 'spike', slot: 2 });
      const iter = min(4, floor(localT / 4) + 1);
      const it = localT - (iter - 1) * 4;
      if (iter === 1) {
        const u = easeInOut((it - 0.6) / 2.8);
        heroSlot = u;
        heroMotion = u > 0.02 && u < 0.98 ? 'walk' : 'idle';
        goodLines = [0, 3, 4];
        bubble = 'Tur 1 / 4 · else → İleri git';
        bubbleTone = 'good';
      } else if (iter === 2) {
        const u = easeInOut((it - 0.6) / 3.0);
        heroSlot = 1 + u * 2;
        heroLift = sin(u * Math.PI) * 46;
        heroMotion = u > 0.02 && u < 0.98 ? 'jump' : 'idle';
        goodLines = [0, 1, 2];
        bubble = 'Tur 2 / 4 · if → Zıpla!';
        bubbleTone = 'good';
        if (it > 0.7) triggerCue('for-jump', 'jump', slotX(1), GROUND - 4, '#b78cff');
      } else if (iter === 3) {
        const u = easeInOut((it - 0.6) / 2.8);
        heroSlot = 3 + u;
        heroMotion = u > 0.02 && u < 0.98 ? 'walk' : 'idle';
        goodLines = [0, 3, 4];
        bubble = 'Tur 3 / 4 · else → İleri git';
        bubbleTone = 'good';
      } else {
        heroSlot = 4;
        heroLift = abs(sin(it * 4)) * 8;
        heroMotion = 'idle';
        goodLines = [0];
        bubble = 'Tur 4 / 4 · Döngü tamamlandı!';
        bubbleTone = 'good';
        triggerCue('for-done', 'good', slotX(4), GROUND - 34, '#6be6a2');
      }
    } else {
      const hasKey = localT >= 3.2;
      const doorOpen = localT >= 6.8;
      if (!hasKey) objs.push({ type: 'key', slot: 1 });
      objs.push({ type: doorOpen ? 'door_open' : 'door_closed', slot: 3 });
      objs.push({ type: 'portal', slot: 4 });

      if (localT < 2.4) {
        const u = easeInOut(localT / 2.4);
        heroSlot = u;
        heroMotion = 'walk';
        goodLines = [0];
        bubble = 'Anahtara doğru…';
      } else if (localT < 4.2) {
        heroSlot = 1;
        heroMotion = 'collect';
        goodLines = [0];
        bubble = 'Anahtar alındı!';
        bubbleTone = 'good';
        if (localT >= 3.0) triggerCue('fin-key', 'collect', slotX(1), GROUND - 26, '#ffd588');
      } else if (localT < 6.0) {
        const u = easeInOut((localT - 4.2) / 1.8);
        heroSlot = 1 + u;
        heroMotion = 'walk';
        goodLines = [1];
        bubble = 'Kapıya gelindi…';
      } else if (localT < 8.2) {
        heroSlot = 2;
        heroMotion = 'collect';
        goodLines = [1, 2];
        bubble = 'Anahtarım var → Kapı açıldı!';
        bubbleTone = 'good';
        if (localT >= 6.6) triggerCue('fin-door', 'good', slotX(3), GROUND - 30, '#f3b567');
      } else {
        const u = easeInOut((localT - 8.2) / 3.4);
        heroSlot = 2 + u * 2;
        heroMotion = u < 0.98 ? 'walk' : 'idle';
        goodLines = [4];
        bubble = 'Maceraya hazırsın!';
        bubbleTone = 'good';
        if (u > 0.85) triggerCue('fin-portal', 'portal', slotX(4), GROUND - 38, '#fff2c2');
      }
    }

    setCodeHighlights(goodLines, badLines);

    // Smooth cinematic camera drift (matching renderer.js proportions)
    const targetCam = heroSlot * 0.45 + elapsed * 0.08;
    smoothCam += (targetCam - smoothCam) * min(1, dt * 4.5);

    // Sky & Parallax Forest (identical to renderer.js draw order & scaling)
    g.fillStyle = smoothWinter > 0.5 ? '#0b1830' : '#240f24';
    g.fillRect(0, 0, W, H);
    drawLayer(0, smoothCam * 7, smoothWinter);
    drawLayer(1, smoothCam * 19, smoothWinter);
    drawLayer(2, smoothCam * 37, smoothWinter);

    // Bridge Deck, Railings, Leaves, Snow & Hanging Lanterns
    drawDeck(smoothCam * slotStep, slotStep, smoothWinter, nowSec);

    // Glowing Tile Markers (exact renderer.js style)
    for (let i = 0; i < slotCount; i++) {
      const sx = slotX(i);
      const passed = i <= heroSlot + 0.1;
      px(g, sx - 16, GROUND - 2, 32, 7, '#1a101a');
      px(g, sx - 14, GROUND - 1, 28, 3, '#ae6133');
      px(g, sx - 11, GROUND - 1, 22, 2, passed ? '#8bfada' : '#ffde7a');
      diamond(sx, GROUND + 5, 4, '#381926', passed ? '#52bca8' : '#ffb44d');
    }

    // Heat Tiles
    for (const ht of heatTiles) {
      drawHeatTile(slotX(ht.slot), GROUND, ht.val);
    }

    // Scene Objects
    for (const o of objs) {
      const ox = slotX(o.slot);
      if (o.type === 'crystal') {
        drawCrystal(ox, GROUND, nowSec);
      } else if (o.type === 'spike') {
        const sp = getObjectSprite(floor(nowSec * 4.7) % 2 ? 'spike1' : 'spike2');
        if (sp) {
          g.drawImage(sp, ox - 24, GROUND - 46);
          light(g, ox, GROUND - 16, 35, '#ff3013', 0.46);
        }
      } else if (o.type === 'key') {
        const sp = getObjectSprite('key');
        const bob = round(sin(nowSec * 4) * 3);
        if (sp) {
          g.drawImage(sp, ox - 29, GROUND - 63 + bob, 58, 58);
          light(g, ox, GROUND - 31, 34, '#ff9f12', 0.53);
        }
      } else if (o.type === 'door_closed' || o.type === 'door_open') {
        const sp = getObjectSprite(o.type === 'door_open' ? 'open' : 'closed');
        if (sp) {
          const w = 46;
          g.drawImage(sp, ox - round(w / 2), GROUND - 61, w, 61);
        }
      } else if (o.type === 'portal') {
        drawPortal(ox, GROUND, nowSec);
      }
    }

    // Lina (Exact renderer.js scale: 84*s x 72*s with contact shadow & walking dust)
    const hx = slotX(heroSlot);
    const hy = GROUND + 1 - round(heroLift);
    const heroScale = min(1.18, max(0.86, slotStep / 80));
    const hw = round(84 * heroScale);
    const hh = round(72 * heroScale);
    const shadow = round(22 - heroLift * 0.15);
    px(g, hx - shadow, GROUND - 1, shadow * 2, 3, '#100914b0');
    light(g, hx - 6, hy - 34, 53, '#ff9c52', 0.14);
    const frame = floor(nowSec * 7.2) % 8;
    const sprite = hero(heroMotion, frame, (nowSec * 1000) % 3650 < 125);
    if (sprite) {
      g.drawImage(sprite, hx - round(hw / 2), hy - round(68 * heroScale), hw, hh);
    }
    if (heroMotion === 'walk') {
      for (let i = 0; i < 6; i++) {
        px(g, hx - 12 - i * 4, GROUND - 3 - abs(round(sin(i + nowSec * 9) * 6)), 3, 2, '#ff98365c');
      }
    }

    // Foreground Foliage (scaled to full H=308 so bushes sit cleanly at the very bottom!)
    drawLayer(3, smoothCam * 122, smoothWinter);

    // Ambient Fireflies / Leaves / Snow (exact renderer.js feel)
    for (const [a, b, c, d] of ambParticles) {
      const fx = round(
        ((a * W - ((nowSec * (6 + d * 12) + smoothCam * (14 + c * 48)) % W) + W) % W) +
          sin(nowSec + b * 52) * 12
      );
      const fy = round((b * H + nowSec * (9 + c * 17)) % H);
      if (smoothWinter > d) {
        const fall = round((b * H + nowSec * (18 + c * 39)) % H);
        const drift = round(fx + cos(nowSec * 1.5 + b * 77) * 7);
        const sz = c > 0.86 ? 3 : c > 0.36 ? 2 : 1;
        px(g, drift, fall, sz, sz, c > 0.36 ? '#f5fbffdc' : '#c5e5ffae');
      } else if (c < 0.48) {
        px(g, fx, fy, 3, 2, '#f44319');
        px(g, fx + round(sin(nowSec * 4 + d * 130) * 2), fy + 1, 2, 2, '#a41816');
      } else {
        px(g, fx, fy, 2, 2, '#ffde75');
        if (d > 0.57) light(g, fx, fy, 6, '#ff820b', 0.45);
      }
    }

    // Burst FX Particles
    for (let i = fxBursts.length - 1; i >= 0; i--) {
      const f = fxBursts[i];
      f.life -= dt;
      if (f.life <= 0) {
        fxBursts.splice(i, 1);
        continue;
      }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += 85 * dt;
      g.save();
      g.globalAlpha = clamp01(f.life / f.maxLife);
      px(g, round(f.x), round(f.y), f.size, f.size, f.color);
      g.restore();
    }

    // Interactive Palette & Tabs UI Demo in Scene 2 ('palette')
    if (sc.id === 'palette') {
      drawPaletteDemo(localT);
    } else {
      // Speech / Decision Bubble cleanly above Lina's head
      drawBubble(hx, hy - round(68 * heroScale) - 34, bubble, bubbleTone);
    }

    // Scene Intro Banner
    drawSceneBanner(sc, localT);

    // Smooth Fade-in / Fade-out Curtain between scenes
    const fadeIn = localT < 0.45 ? 1 - localT / 0.45 : 0;
    const fadeOut = sc.duration - localT < 0.45 ? 1 - (sc.duration - localT) / 0.45 : 0;
    const fade = max(fadeIn, fadeOut);
    if (fade > 0.01) {
      g.fillStyle = `rgba(18, 10, 28, ${(fade * 0.88).toFixed(2)})`;
      g.fillRect(0, 0, W, H);
    }
  }

  function isPortrait() {
    return matchMedia('(orientation: portrait)').matches;
  }

  function tick(now) {
    if (!active) return;
    if (!lastFrameTime) lastFrameTime = now;
    const dt = min(0.08, max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    if (!paused && !isPortrait()) {
      elapsed += dt;
    }

    if (elapsed >= TOTAL_DURATION) {
      finish();
      return;
    }

    const { index, local } = getSceneAt(elapsed);
    if (index !== currentSceneIdx) {
      currentSceneIdx = index;
      renderScenePanel(index);
    }

    updateProgressUI(elapsed, index);
    drawSceneCanvas(index, local, now * 0.001, dt);

    rafId = requestAnimationFrame(tick);
  }

  function finish() {
    if (!active) return;
    active = false;
    stopMusicLoop();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    const overlay = $('intro-overlay');
    if (overlay) overlay.hidden = true;
    document.body.classList.remove('intro-open');
    const cb = onCompleteCb;
    onCompleteCb = null;
    cb?.();
  }

  function jumpToScene(idx) {
    const clamped = max(0, min(SCENES.length - 1, idx));
    elapsed = SCENE_STARTS[clamped] + 0.01;
    currentSceneIdx = -1;
    fxBursts = [];
    lastFrameTime = performance.now();
  }

  function togglePause() {
    paused = !paused;
    const btn = $('btn-intro-pause');
    if (btn) btn.textContent = paused ? '▶ Devam' : '⏸ Duraklat';
    lastFrameTime = performance.now();
  }

  function toggleMusic() {
    musicEnabled = !musicEnabled;
    updateMusicButton();
    if (musicEnabled) {
      ensureAudio();
      startMusicLoop();
    } else {
      stopMusicLoop();
    }
  }

  let wired = false;
  function wireControls() {
    if (wired) return;
    wired = true;
    canvas = $('intro-canvas');
    if (canvas) g = canvas.getContext('2d', { alpha: false });

    const segWrap = $('intro-progress');
    if (segWrap) {
      segWrap.innerHTML = SCENES.map(
        (s, i) =>
          `<button type="button" class="intro-seg" data-idx="${i}" title="${s.title}"><i></i></button>`
      ).join('');
      segWrap.querySelectorAll('.intro-seg').forEach((btn) => {
        btn.addEventListener('click', () => jumpToScene(Number(btn.dataset.idx)));
      });
    }

    $('btn-intro-skip')?.addEventListener('click', finish);
    $('btn-intro-pause')?.addEventListener('click', togglePause);
    $('btn-intro-music')?.addEventListener('click', toggleMusic);
    $('btn-intro-prev')?.addEventListener('click', () => jumpToScene(max(0, currentSceneIdx - 1)));
    $('btn-intro-next')?.addEventListener('click', () => {
      if (currentSceneIdx >= SCENES.length - 1) finish();
      else jumpToScene(currentSceneIdx + 1);
    });
    window.addEventListener('resize', () => {
      if (active) resizeCanvas();
    });
  }

  function start({ onComplete } = {}) {
    wireControls();
    const overlay = $('intro-overlay');
    if (!overlay || !canvas) {
      onComplete?.();
      return;
    }
    onCompleteCb = onComplete || null;
    active = true;
    paused = false;
    elapsed = 0;
    currentSceneIdx = -1;
    lastFrameTime = 0;
    smoothWinter = 0;
    smoothCam = 0;
    fxBursts = [];

    const pauseBtn = $('btn-intro-pause');
    if (pauseBtn) pauseBtn.textContent = '⏸ Duraklat';
    updateMusicButton();

    document.body.classList.add('intro-open');
    overlay.hidden = false;
    resizeCanvas();
    startMusicLoop();
    rafId = requestAnimationFrame(tick);
  }

  R.Intro = {
    start,
    skip: finish,
    get isOpen() {
      return active;
    },
    get totalDuration() {
      return TOTAL_DURATION;
    },
  };
})(window.Robox);
