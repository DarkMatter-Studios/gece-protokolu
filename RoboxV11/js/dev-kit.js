// RoboxV11 Geliştirici Test Kiti (Sadece geliştirici için ayrı modül)
// Açma / Kapatma: Ctrl + Shift + D  (veya Alt + Shift + D)  veya URL'ye ?dev=1 ekle
(function (R) {
  'use strict';

  const act = (type) => ({ type });
  const move = act('move_forward');
  const jump = act('jump_over');
  const get = act('collect');
  const door = act('open_door');
  const test = (condition, ...body) => ({ type: 'if', condition, body });
  const elif = (condition, ...body) => ({ type: 'else_if', condition, body });
  const fallback = (...body) => ({ type: 'else', body });
  const times = (count, ...body) => ({ type: 'repeat', count, body });
  const compare = (left, op, right) => ({ left, op, right });
  const heat = (op, v) => compare('Isı', op, v);
  const bag = (v) => compare('Çanta', '>', v);
  const regulate = (n) =>
    times(n, test(heat('>', '7'), act('cool')), elif(heat('<', '3'), act('warm')), fallback(move));

  // 10 bölümün doğrulanmış örnek çözümleri
  const SOLUTIONS = [
    [move, move, get, move, jump],
    [move, test('front_hazard', jump), move],
    [move, get, move, test('has_key', door), move, move],
    [times(4, test('front_hazard', jump), fallback(move))],
    [times(5, test('on_crystal', get), elif('front_hazard', jump), fallback(move))],
    [times(5, test(heat('>', '5'), jump), fallback(move))],
    [times(5, test(heat('<', '3'), jump), fallback(move))],
    [move, get, move, move, get, move, test(bag('1'), door), move, move],
    [regulate(7)],
    [move, get, regulate(6), test(bag('0'), door), move, move],
  ];

  const clone = (v) => JSON.parse(JSON.stringify(v));

  let panel = null;
  let pill = null;
  let isVisible = false;
  let isMinimized = false;

  function injectStyles() {
    if (document.getElementById('robox-devkit-style')) return;
    const style = document.createElement('style');
    style.id = 'robox-devkit-style';
    style.textContent = `
      #dev-kit-panel {
        position: fixed;
        top: 12px;
        right: 12px;
        z-index: 9999;
        width: 286px;
        background: #1a1226f5;
        color: #fff2d9;
        border: 2px solid #f3b567;
        box-shadow: 0 10px 30px rgba(0,0,0,0.7), inset 0 0 0 2px #3b2435;
        font: 600 12px/1.35 'Kode Mono', monospace;
        user-select: none;
      }
      #dev-kit-panel[hidden], #dev-kit-pill[hidden] { display: none !important; }
      .dk-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 6px 8px;
        background: #2f1d2e;
        border-bottom: 2px solid #8a563b;
        cursor: move;
      }
      .dk-head b { color: #ffd588; letter-spacing: 0.06em; font-size: 11px; }
      .dk-head-btns { display: flex; gap: 4px; }
      .dk-icon-btn {
        background: #1a1226;
        color: #e6d7f5;
        border: 1px solid #6a5382;
        padding: 1px 6px;
        cursor: pointer;
        font: inherit;
      }
      .dk-icon-btn:hover { border-color: #f3b567; color: #fff; }
      .dk-body {
        padding: 8px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        max-height: 78vh;
        overflow-y: auto;
      }
      .dk-sec-title {
        font-size: 10px;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: #b5a3cc;
        margin-bottom: 3px;
      }
      .dk-grid-5 {
        display: grid;
        grid-template-columns: repeat(5, 1fr);
        gap: 4px;
      }
      .dk-grid-2 {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 5px;
      }
      .dk-btn {
        background: #2a203b;
        color: #f2e8ff;
        border: 1px solid #5c4b75;
        padding: 5px 6px;
        cursor: pointer;
        font: 700 11px/1.2 'Kode Mono', monospace;
        text-align: center;
      }
      .dk-btn:hover { background: #3b2d52; border-color: #f3b567; }
      .dk-btn.active { background: #4e323c; border-color: #f3b567; color: #ffd588; }
      .dk-btn.green { background: #1a4737; border-color: #5ed49a; color: #d8ffeb; }
      .dk-btn.green:hover { background: #235c48; }
      .dk-btn.gold { background: #4d351e; border-color: #f3b567; color: #ffe7b3; }
      .dk-btn.gold:hover { background: #664628; }
      .dk-btn.red { background: #4a1e29; border-color: #d96672; color: #ffd6da; }
      .dk-btn.red:hover { background: #632837; }
      .dk-status {
        font-size: 10px;
        color: #9be8c2;
        background: #120d1c;
        border: 1px solid #3c3152;
        padding: 4px 6px;
        text-align: center;
      }
      #dev-kit-pill {
        position: fixed;
        bottom: 10px;
        right: 10px;
        z-index: 9999;
        background: #2f1d2e;
        color: #ffd588;
        border: 2px solid #f3b567;
        padding: 5px 10px;
        font: 700 11px 'Kode Mono', monospace;
        cursor: pointer;
        box-shadow: 0 4px 14px rgba(0,0,0,0.6);
      }
    `;
    document.head.appendChild(style);
  }

  function setStatus(msg) {
    const el = panel?.querySelector('.dk-status');
    if (el) el.textContent = msg;
  }

  function refreshActiveLevel() {
    if (!panel) return;
    const cur = R.App?.currentLevelIndex ?? 0;
    panel.querySelectorAll('[data-dk-lvl]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.dkLvl) === cur);
    });
  }

  function ensureLoggedIn() {
    if (R.Tracker?.student) return;
    const nameEl = document.getElementById('input-full-name');
    const schoolEl = document.getElementById('input-school-name');
    const gradeEl = document.getElementById('input-grade');
    const deptEl = document.getElementById('input-department');
    const form = document.getElementById('student-login-form');
    if (nameEl && schoolEl && gradeEl && deptEl && form) {
      nameEl.value = 'Dev Tester';
      schoolEl.value = 'Test Okulu';
      gradeEl.value = '8. Sınıf';
      deptEl.value = 'Genel Yetenek';
      form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }
  }

  function fillSolution() {
    const idx = R.App?.currentLevelIndex ?? 0;
    const sol = SOLUTIONS[idx];
    if (!sol || !R.BlockWorkspace?.setProgram) return false;
    R.BlockWorkspace.setProgram(clone(sol));
    setStatus(`Bölüm ${idx + 1} doğru kodu dolduruldu.`);
    return true;
  }

  function buildUI() {
    if (panel) return;
    injectStyles();

    panel = document.createElement('aside');
    panel.id = 'dev-kit-panel';
    panel.hidden = true;
    panel.innerHTML = `
      <div class="dk-head" title="Sürüklemek için tut">
        <b>⚙ ROBOX DEV KİT</b>
        <div class="dk-head-btns">
          <button type="button" class="dk-icon-btn" data-dk-act="min" title="Küçült">_</button>
          <button type="button" class="dk-icon-btn" data-dk-act="close" title="Kapat (Ctrl+Shift+D)">✕</button>
        </div>
      </div>
      <div class="dk-body">
        <div>
          <div class="dk-sec-title">Bölüme Direkt Atla</div>
          <div class="dk-grid-5">
            ${Array.from({ length: 10 }, (_, i) => `<button type="button" class="dk-btn" data-dk-lvl="${i}">B${i + 1}</button>`).join('')}
          </div>
        </div>
        <div>
          <div class="dk-sec-title">Hızlı Geçiş & Çözüm</div>
          <div class="dk-grid-2">
            <button type="button" class="dk-btn green" data-dk-act="pass">⏩ Anında Geç</button>
            <button type="button" class="dk-btn green" data-dk-act="solveRun">▶ Çöz & Çalıştır</button>
            <button type="button" class="dk-btn gold" data-dk-act="fill">🧩 Kodu Doldur</button>
            <button type="button" class="dk-btn gold" data-dk-act="unlockAll">🔓 Hepsini Aç</button>
          </div>
        </div>
        <div>
          <div class="dk-sec-title">Giriş, İntro & Test</div>
          <div class="dk-grid-2">
            <button type="button" class="dk-btn" data-dk-act="quickLogin">⚡ Hızlı Giriş</button>
            <button type="button" class="dk-btn" data-dk-act="toggleIntro">🎬 İntro Aç/Atla</button>
            <button type="button" class="dk-btn" data-dk-act="unlockHint">💡 İpucuyu Aç</button>
            <button type="button" class="dk-btn gold" data-dk-act="openFinale">👑 Oyun Sonu</button>
            <button type="button" class="dk-btn red" data-dk-act="clearData">🗑 Kaydı Sıfırla</button>
          </div>
        </div>
        <div class="dk-status">Kısayol: Ctrl + Shift + D</div>
      </div>
    `;

    pill = document.createElement('button');
    pill.id = 'dev-kit-pill';
    pill.type = 'button';
    pill.hidden = true;
    pill.textContent = '⚙ DEV';
    pill.addEventListener('click', () => {
      isMinimized = false;
      pill.hidden = true;
      panel.hidden = false;
      refreshActiveLevel();
    });

    document.body.append(panel, pill);

    // Dragging support on header
    const head = panel.querySelector('.dk-head');
    let drag = null;
    head.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      const r = panel.getBoundingClientRect();
      drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
      head.setPointerCapture(e.pointerId);
    });
    head.addEventListener('pointermove', (e) => {
      if (!drag) return;
      panel.style.right = 'auto';
      panel.style.left = Math.max(4, Math.min(window.innerWidth - panel.offsetWidth - 4, e.clientX - drag.dx)) + 'px';
      panel.style.top = Math.max(4, Math.min(window.innerHeight - 40, e.clientY - drag.dy)) + 'px';
    });
    head.addEventListener('pointerup', () => (drag = null));

    // Button actions
    panel.addEventListener('click', (e) => {
      const lvlBtn = e.target.closest('[data-dk-lvl]');
      if (lvlBtn) {
        const idx = Number(lvlBtn.dataset.dkLvl);
        ensureLoggedIn();
        if (R.Intro?.isOpen) R.Intro.skip();
        R.App?.unlockAll?.();
        R.App?.loadLevel?.(idx);
        refreshActiveLevel();
        setStatus(`Bölüm ${idx + 1} yüklendi.`);
        return;
      }

      const actBtn = e.target.closest('[data-dk-act]');
      if (!actBtn) return;
      const action = actBtn.dataset.dkAct;

      if (action === 'close') {
        hide();
      } else if (action === 'min') {
        isMinimized = true;
        panel.hidden = true;
        pill.hidden = false;
      } else if (action === 'quickLogin') {
        ensureLoggedIn();
        if (R.Intro?.isOpen) R.Intro.skip();
        refreshActiveLevel();
        setStatus('Test hesabı ile giriş yapıldı.');
      } else if (action === 'unlockAll') {
        ensureLoggedIn();
        if (R.Intro?.isOpen) R.Intro.skip();
        R.App?.unlockAll?.();
        setStatus('Tüm 10 bölüm açıldı.');
      } else if (action === 'fill') {
        ensureLoggedIn();
        if (R.Intro?.isOpen) R.Intro.skip();
        fillSolution();
      } else if (action === 'solveRun') {
        ensureLoggedIn();
        if (R.Intro?.isOpen) R.Intro.skip();
        if (fillSolution()) {
          R.App?.run?.();
          setStatus('Doğru kod çalıştırılıyor…');
        }
      } else if (action === 'pass') {
        ensureLoggedIn();
        if (R.Intro?.isOpen) R.Intro.skip();
        R.App?.instantPass?.();
        refreshActiveLevel();
        setStatus(`Bölüm geçildi → Şimdi B${(R.App?.currentLevelIndex ?? 0) + 1}`);
      } else if (action === 'toggleIntro') {
        if (R.Intro?.isOpen) {
          R.Intro.skip();
          setStatus('İntro atlandı.');
        } else {
          ensureLoggedIn();
          R.Intro?.start?.();
          setStatus('90 sn V1 introsu başlatıldı.');
        }
      } else if (action === 'unlockHint') {
        ensureLoggedIn();
        if (R.Intro?.isOpen) R.Intro.skip();
        R.App?.unlockHint?.();
        setStatus('İpucu butonu açıldı (3 yanlış simüle edildi).');
      } else if (action === 'openFinale') {
        ensureLoggedIn();
        if (R.Intro?.isOpen) R.Intro.skip();
        R.BlockGuide?.close?.();
        R.Finale?.start?.();
        setStatus('Oyun sonu özel görevi açıldı.');
      } else if (action === 'clearData') {
        try {
          localStorage.clear();
          sessionStorage.clear();
        } catch {}
        location.reload();
      }
    });
  }

  function show() {
    buildUI();
    isVisible = true;
    isMinimized = false;
    panel.hidden = false;
    pill.hidden = true;
    refreshActiveLevel();
  }

  function hide() {
    isVisible = false;
    isMinimized = false;
    if (panel) panel.hidden = true;
    if (pill) pill.hidden = true;
  }

  function toggle() {
    if (isVisible) hide();
    else show();
  }

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.altKey) && e.shiftKey && e.code === 'KeyD') {
      e.preventDefault();
      toggle();
    }
  });

  // URL'de ?dev=1 varsa otomatik aç
  if (new URLSearchParams(location.search).get('dev') === '1') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', show);
    } else {
      show();
    }
  }

  R.DevKit = { show, hide, toggle, solutions: SOLUTIONS };
})(window.Robox);
