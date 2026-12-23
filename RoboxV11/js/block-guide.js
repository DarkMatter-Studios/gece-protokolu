// Versiyon 2: Oyun ilerledikçe açılan her yeni bloğu ve sekmeyi anında tanıtan rehber sistemi
(function (R) {
  'use strict';

  const SEEN_KEY_PREFIX = 'robox_v11_v2_seen_';

  // Her bölümde ilk kez gelen bloklar ve kavramlar
  const LEVEL_UNLOCKS = {
    1: [
      {
        id: 'move_forward',
        icon: 'move_forward',
        name: 'İleri git',
        tab: 'Hareket sekmesi',
        color: '#6be6a2',
        desc: 'Lina’yı önündeki güvenli taşa doğru 1 adım ilerletir.',
        example: 'Başla → İleri git',
      },
      {
        id: 'collect',
        icon: 'collect',
        name: 'Kristali topla',
        tab: 'Hareket sekmesi',
        color: '#ffd588',
        desc: 'Lina kristalin tam üstünde durduğunda kristali çantasına alır.',
        example: 'İleri git → Kristali topla',
      },
      {
        id: 'jump_over',
        icon: 'jump_over',
        name: 'Zıpla',
        tab: 'Hareket sekmesi',
        color: '#72d8ff',
        desc: 'Öndeki dikenin veya tehlikeli taşın üzerinden atlayarak 2 taş ileri geçer.',
        example: 'Dikenden hemen önce → Zıpla',
      },
    ],
    2: [
      {
        id: 'if',
        icon: 'if',
        name: 'if (Eğer)',
        tab: 'Kararlar sekmesi',
        color: '#f28fb3',
        desc: 'Bir koşulu kontrol eder. Koşul DOĞRU ise içindeki blokları çalıştırır, YANLIŞ ise atlar.',
        example: 'if (Önde diken var) { Zıpla }',
      },
    ],
    3: [
      {
        id: 'open_door',
        icon: 'open_door',
        name: 'Kapıyı aç & Anahtar',
        tab: 'Hareket sekmesi',
        color: '#f3b567',
        desc: 'Önce anahtarı topla. Kapının önünde durduğunda if (Anahtarım var) içinde Kapıyı aç bloğunu kullan.',
        example: 'if (Anahtarım var) { Kapıyı aç }',
      },
    ],
    4: [
      {
        id: 'repeat',
        icon: 'repeat',
        name: 'Tekrarla (for döngüsü)',
        tab: 'Kararlar sekmesi',
        color: '#c29bff',
        desc: 'İçine koyduğun blokları seçtiğin sayı kadar baştan tekrar çalıştırır. Aynı kodları alt alta yazmanı önler.',
        example: 'Tekrarla (4) { ... }',
      },
      {
        id: 'else',
        icon: 'if',
        name: 'else (Değilse)',
        tab: 'Kararlar sekmesi',
        color: '#f28fb3',
        desc: 'Hemen üstündeki if koşulu YANLIŞ olduğunda çalışır. İki olasılıktan biri mutlaka gerçekleşir.',
        example: 'if (Diken) { Zıpla } else { İleri git }',
      },
    ],
    5: [
      {
        id: 'else_if',
        icon: 'if',
        name: 'else if (Değilse Eğer)',
        tab: 'Kararlar sekmesi',
        color: '#f28fb3',
        desc: 'İkiden fazla olasılık olduğunda kullanılır. Üstteki if yanlışsa ikinci koşulu dener; ilk doğru dal çalışır.',
        example: 'if (Kristal) { Topla } else if (Diken) { Zıpla } else { İleri git }',
      },
    ],
    6: [
      {
        id: 'heat_concept',
        icon: 'warm',
        name: 'Isı Taşları (Isı > 5)',
        tab: 'Kararlar sekmesi',
        color: '#ff8a5b',
        desc: 'Taşların üzerindeki sayılar sıcaklığı gösterir. Sayı yazmayan taşların ısısı 5 kabul edilir. Isı > 5 ise o taş sıcaktır!',
        example: 'if (Isı > 5) { Zıpla } else { İleri git }',
      },
    ],
    7: [
      {
        id: 'values_tab',
        icon: 'target',
        name: 'Değerler Sekmesi (Koşul Kurma)',
        tab: 'Değerler sekmesi',
        color: '#72d8ff',
        desc: 'Artık kendi koşulunu kurabilirsin! Değerler sekmesinden değişkeni (Isı), işareti (<, >, ==) ve sayıyı if yuvalarına yerleştir.',
        example: 'if ( Isı  <  3 ) { Zıpla }',
      },
    ],
    8: [
      {
        id: 'bag_var',
        icon: 'collect',
        name: 'Çanta Değişkeni',
        tab: 'Değerler sekmesi',
        color: '#ffd588',
        desc: 'Çanta, topladığın kristal sayısını tutar. Kapıyı açmadan önce Değerler sekmesinden Çanta değişkenini kontrol et.',
        example: 'if ( Çanta  >  1 ) { Kapıyı aç }',
      },
    ],
    9: [
      {
        id: 'cool',
        icon: 'cool',
        name: 'Soğut',
        tab: 'Hareket sekmesi',
        color: '#72d8ff',
        desc: 'Öndeki aşırı sıcak taşın (Isı > 7) sıcaklığını güvenli 5 değerine düşürür. Lina yerinde kalır.',
        example: 'if (Isı > 7) { Soğut }',
      },
      {
        id: 'warm',
        icon: 'warm',
        name: 'Isıt',
        tab: 'Hareket sekmesi',
        color: '#ff8a5b',
        desc: 'Öndeki donmuş taşın (Isı < 3) sıcaklığını güvenli 5 değerine çıkarır. Lina yerinde kalır.',
        example: 'else if (Isı < 3) { Isıt }',
      },
    ],
  };

  let overlay = null;
  let onCloseCb = null;

  function seenStorageKey() {
    const sk = R.Tracker?.student?.studentKey || 'guest';
    return SEEN_KEY_PREFIX + sk;
  }

  function getSeenSet() {
    try {
      const arr = JSON.parse(localStorage.getItem(seenStorageKey()) || '[]');
      return new Set(Array.isArray(arr) ? arr : []);
    } catch {
      return new Set();
    }
  }

  function markSeen(ids) {
    try {
      const set = getSeenSet();
      ids.forEach((id) => set.add(id));
      localStorage.setItem(seenStorageKey(), JSON.stringify([...set]));
    } catch {}
  }

  function injectStyles() {
    if (document.getElementById('robox-block-guide-style')) return;
    const style = document.createElement('style');
    style.id = 'robox-block-guide-style';
    style.textContent = `
      #block-guide-overlay {
        position: fixed;
        inset: 0;
        z-index: 44;
        background: rgba(11, 6, 19, 0.82);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: max(10px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right))
          max(10px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
      }
      #block-guide-overlay[hidden] { display: none; }
      .bg-card {
        width: min(94vw, 660px);
        max-height: 92dvh;
        overflow-y: auto;
        background: #211a2c;
        clip-path: var(--cut);
        box-shadow:
          inset 0 0 0 3px #a86b44,
          inset 0 0 0 6px #3c2635,
          inset 0 -7px #140d1d,
          0 16px 42px rgba(0, 0, 0, 0.72);
        padding: 14px 16px 16px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        color: #fff2d9;
      }
      .bg-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        border-bottom: 2px solid #4c3756;
        padding-bottom: 8px;
      }
      .bg-kicker {
        display: inline-block;
        font-size: 0.76em;
        font-weight: 700;
        letter-spacing: 0.1em;
        color: #ffd588;
        background: #3c2432;
        padding: 3px 9px;
        clip-path: var(--cut);
        box-shadow: inset 0 0 0 1px #a86b44;
      }
      .bg-level-label {
        font-size: 0.84em;
        color: #d6c8eb;
        font-weight: 700;
      }
      .bg-list {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 9px;
      }
      .bg-item {
        background: #171123;
        border: 2px solid #4e3f66;
        border-left: 4px solid var(--accent, #f3b567);
        padding: 10px 11px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .bg-item-top {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .bg-item-icon {
        width: 28px;
        height: 28px;
        flex: none;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #271d38;
        border: 1px solid var(--accent, #f3b567);
        color: var(--accent, #ffd588);
      }
      .bg-item-icon .icon {
        width: 16px;
        height: 16px;
      }
      .bg-item-title {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      .bg-item-title b {
        font-size: 0.94em;
        color: #fff5e1;
      }
      .bg-tab-pill {
        font-size: 0.7em;
        color: var(--accent, #f3b567);
        font-weight: 700;
      }
      .bg-item-desc {
        margin: 0;
        font-size: 0.8em;
        line-height: 1.42;
        color: #dfd4ef;
      }
      .bg-item-ex {
        font-size: 0.74em;
        background: #100c1a;
        border: 1px solid #3c3152;
        color: #9ff7c8;
        padding: 4px 7px;
        font-weight: 700;
      }
      .bg-foot {
        display: flex;
        justify-content: flex-end;
        padding-top: 2px;
      }
      .bg-ok-btn {
        min-height: 38px;
        padding: 0 20px;
        font-size: 0.9em;
        --face: #6be6a2;
        --edge: #9df9bc;
        --low: #2d8f65;
        color: #102d29;
      }
      @media (max-height: 430px) {
        .bg-card { padding: 10px 12px; gap: 7px; }
        .bg-item { padding: 7px 9px; gap: 4px; }
        .bg-item-desc { font-size: 0.75em; }
        .bg-ok-btn { min-height: 32px; font-size: 0.82em; }
      }
    `;
    document.head.appendChild(style);
  }

  function ensureOverlay() {
    if (overlay) return overlay;
    injectStyles();
    overlay = document.createElement('section');
    overlay.id = 'block-guide-overlay';
    overlay.setAttribute('aria-label', 'Yeni Blok Rehberi');
    overlay.hidden = true;
    overlay.innerHTML = `
      <div class="bg-card" role="dialog" aria-modal="true" aria-labelledby="bg-heading">
        <header class="bg-head">
          <span id="bg-heading" class="bg-kicker">✨ YENİ BLOK AÇILDI!</span>
          <span id="bg-level-label" class="bg-level-label"></span>
        </header>
        <div id="bg-list" class="bg-list"></div>
        <footer class="bg-foot">
          <button id="btn-bg-ok" type="button" class="pixel bg-ok-btn">▶ Anladım, Devam Et</button>
        </footer>
      </div>
    `;
    document.body.appendChild(overlay);
    overlay.querySelector('#btn-bg-ok').addEventListener('click', close);
    return overlay;
  }

  function close() {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    const cb = onCloseCb;
    onCloseCb = null;
    cb?.();
  }

  function showItems(level, items, onClose) {
    const el = ensureOverlay();
    el.querySelector('#bg-level-label').textContent = `Bölüm ${level.id} · ${level.title}`;
    const listEl = el.querySelector('#bg-list');
    listEl.innerHTML = items
      .map(
        (it) => `
          <article class="bg-item" style="--accent:${it.color}">
            <div class="bg-item-top">
              <div class="bg-item-icon">${R.icon ? R.icon(it.icon) : ''}</div>
              <div class="bg-item-title">
                <b>${it.name}</b>
                <span class="bg-tab-pill">📂 ${it.tab}</span>
              </div>
            </div>
            <p class="bg-item-desc">${it.desc}</p>
            <div class="bg-item-ex">${it.example}</div>
          </article>
        `
      )
      .join('');
    onCloseCb = onClose || null;
    el.hidden = false;
  }

  function checkLevel(level, { force = false, onClose } = {}) {
    if (!level) return false;
    if (!force && R.Tracker?.version !== 'v2') return false;
    const params = new URLSearchParams(location.search);
    if (!force && params.get('autologin') === '1') return false;

    const unlocks = LEVEL_UNLOCKS[level.id];
    if (!unlocks || !unlocks.length) return false;

    const seen = getSeenSet();
    const toShow = force ? unlocks : unlocks.filter((u) => !seen.has(u.id));
    if (!toShow.length) return false;

    markSeen(toShow.map((u) => u.id));
    showItems(level, toShow, onClose);
    return true;
  }

  function resetSeen() {
    try {
      localStorage.removeItem(seenStorageKey());
    } catch {}
  }

  R.BlockGuide = {
    checkLevel,
    close,
    resetSeen,
    get isOpen() {
      return Boolean(overlay && !overlay.hidden);
    },
  };
})(window.Robox);
