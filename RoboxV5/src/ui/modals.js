import { levels } from '../core/engine.js';
import { ICONS } from './icons.js';
import { crossfadeElement } from './transition.js';

const TONE_MAP = {
  primary: 'lego-btn--primary',
  success: 'lego-btn--success',
  secondary: 'lego-btn--secondary',
  sky: 'lego-btn--secondary',
  amber: 'lego-btn--warning',
  warning: 'lego-btn--warning',
  danger: 'lego-btn--danger',
  ghost: 'lego-btn--neutral',
  neutral: 'lego-btn--neutral'
};

export class ModalManager {
  constructor(dialogEl, { audio, overlays, onSelectLevel, onResetSave }) {
    this.dialog = dialogEl;
    this.body = dialogEl.querySelector('#modal-body');
    this.audio = audio;
    this.overlays = overlays;
    this.onSelectLevel = onSelectLevel;
    this.onResetSave = onResetSave;
    this.currentId = null;
    this._closeTimer = null;

    this.dialog.addEventListener('click', (e) => {
      if (e.target === this.dialog) this.close();
    });
    this.dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      this.close();
    });
    this.dialog.addEventListener('close', () => {
      clearTimeout(this._closeTimer);
      this._closeTimer = null;
      this.dialog.classList.remove('is-closing');
      const id = this.currentId;
      this.currentId = null;
      if (id) this.overlays?.notifyClosed(id);
    });
  }

  _openModal(id) {
    clearTimeout(this._closeTimer);
    this._closeTimer = null;
    this.dialog.classList.remove('is-closing');
    this.overlays?.open(id, () => this.close());
    this.currentId = id;
    this.dialog.dataset.modalId = id;
    if (!this.dialog.open) this.dialog.showModal();
  }

  _present(id, renderFn) {
    clearTimeout(this._closeTimer);
    this._closeTimer = null;
    if (this.dialog.open && !this.dialog.classList.contains('is-closing')) {
      this._openModal(id);
      crossfadeElement(this.body, renderFn, { outMs: 160, inMs: 220 });
    } else {
      this.body.classList.remove('xfade-out');
      renderFn();
      this._openModal(id);
    }
  }

  close(immediate = false) {
    clearTimeout(this._closeTimer);
    this._closeTimer = null;
    if (!this.dialog.open) {
      if (this.currentId) {
        const id = this.currentId;
        this.currentId = null;
        this.overlays?.notifyClosed(id);
      }
      return;
    }
    const reduced = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    if (immediate || reduced) {
      this.dialog.classList.remove('is-closing');
      this.dialog.close();
      return;
    }
    if (this.dialog.classList.contains('is-closing')) return;
    this.dialog.classList.add('is-closing');
    this._closeTimer = setTimeout(() => {
      this._closeTimer = null;
      this.dialog.classList.remove('is-closing');
      if (this.dialog.open) this.dialog.close();
    }, 220);
  }

  _modalHeader(title) {
    return `
      <header class="modal-head">
        <h2>${title}</h2>
        <button type="button" class="icon-btn-sm" id="m-x-close" aria-label="Kapat">${ICONS.close}</button>
      </header>
    `;
  }

  _bindHeaderClose() {
    const xBtn = this.body.querySelector('#m-x-close');
    if (xBtn) xBtn.onclick = () => this.close();
  }

  showMessage(title, text, buttons = []) {
    this._present('message', () => {
      this.body.innerHTML = `
        ${this._modalHeader(title)}
        <p class="modal-copy"></p>
        <div class="modal-actions" id="m-msg-actions"></div>
      `;
      this.body.querySelector('.modal-copy').textContent = text;
      const row = this.body.querySelector('#m-msg-actions');
      for (const [label, fn, tone = 'success'] of buttons) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `lego-btn ${TONE_MAP[tone] || 'lego-btn--primary'}`;
        b.textContent = label;
        b.onclick = () => {
          this.close();
          fn?.();
        };
        row.append(b);
      }
      this._bindHeaderClose();
    });
  }

  showChapters(highestLevel) {
    this._present('chapters', () => {
      this.body.innerHTML = `
        ${this._modalHeader('Bölümler')}
        <p class="modal-copy">Açık olan bölümlerden birini seçip doğrudan başlayabilirsin.</p>
        <div class="chapter-pills">
          ${levels
            .map((lv, idx) => {
              const unlocked = idx <= highestLevel;
              return `
              <button type="button" class="lego-btn ${unlocked ? 'lego-btn--secondary' : 'lego-btn--neutral'} chapter-card-btn" data-ch="${idx}" ${unlocked ? '' : 'disabled'}>
                <span class="chapter-card-meta">
                  <strong>${idx + 1}. ${lv.name}</strong>
                  <span class="chapter-card-sub">${lv.site} • ${lv.part}</span>
                </span>
                <span class="chapter-status-tag">${unlocked ? `${ICONS.check}<span>AÇIK</span>` : `${ICONS.lock}<span>KİLİTLİ</span>`}</span>
              </button>`;
            })
            .join('')}
        </div>
        <div class="modal-actions">
          <button type="button" class="lego-btn lego-btn--neutral" id="m-close">Kapat</button>
        </div>
      `;
      this.body.querySelectorAll('button[data-ch]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.close();
          this.onSelectLevel?.(Number(btn.dataset.ch));
        });
      });
      this.body.querySelector('#m-close').onclick = () => this.close();
      this._bindHeaderClose();
    });
  }

  showVictory(levelIndex, stats, onNext, onReplay) {
    this._present('victory', () => {
      const level = levels[levelIndex];
      const isFinal = levelIndex === levels.length - 1;
      this.body.innerHTML = `
        ${this._modalHeader(isFinal ? 'Kişisel hafıza tamamlandı' : `${level.part} takıldı`)}
        <div class="record">KAYIT 0${levelIndex + 1} / 04 · ${level.name}</div>
        <p class="modal-copy">“${level.memory}”</p>
        ${
          isFinal
            ? `<dl class="stats-grid">
                <div><dt>Onarım</dt><dd>%100</dd></div>
                <div><dt>Program</dt><dd>${stats.runs}</dd></div>
                <div><dt>Komut</dt><dd>${stats.blocks}</dd></div>
                <div><dt>Döngü</dt><dd>${stats.loops}</dd></div>
                <div><dt>Koşul</dt><dd>${stats.ifs}</dd></div>
                <div><dt>Başarı</dt><dd>%${Math.round((100 * stats.blocks) / Math.max(1, stats.blocks + stats.errors))}</dd></div>
              </dl>`
            : ''
        }
        <div class="modal-actions">
          <button type="button" class="lego-btn lego-btn--neutral" id="m-close">Kapat</button>
          <button type="button" class="lego-btn lego-btn--success" id="m-next">
            <span>${isFinal ? 'Hafızayı izle' : 'Sonraki Bölüm'}</span>${ICONS.arrowRight}
          </button>
        </div>
      `;
      this.body.querySelector('#m-next').onclick = () => {
        this.close();
        isFinal ? onReplay?.() : onNext?.();
      };
      this.body.querySelector('#m-close').onclick = () => this.close();
      this._bindHeaderClose();
    });
  }

  showSettings(highestLevel, { includeChapters = true } = {}) {
    this._present('settings', () => {
      const p = this.audio.prefs;
      const channels = [
        ['master', 'Genel Ses'],
        ['music', 'Müzik'],
        ['sfx', 'Blok ve Dünya Efektleri'],
        ['voice', 'Arayüz Sesleri']
      ];
      this.body.innerHTML = `
        ${this._modalHeader('Ayarlar')}
        <div class="settings-section">
          <h3>Ses Kanalları</h3>
          ${channels
            .map(
              ([key, label]) => `
            <label class="slider-row">
              <span>${label}</span>
              <input type="range" min="0" max="100" value="${Math.round(p[key] * 100)}" data-vol="${key}">
              <b data-vol-val="${key}">%${Math.round(p[key] * 100)}</b>
            </label>`
            )
            .join('')}
        </div>
        ${
          includeChapters
            ? `<div class="settings-section">
                <h3>Bölümler</h3>
                <button type="button" class="lego-btn lego-btn--secondary lego-btn--block" id="m-open-chapters">
                  ${ICONS.chapters}<span>Bölüm Seçimini Aç</span>
                </button>
              </div>`
            : ''
        }
        <div id="reset-confirm-slot"></div>
        <div class="modal-actions">
          <button type="button" class="lego-btn lego-btn--danger" id="m-reset">Kaydı Sıfırla</button>
          <button type="button" class="lego-btn lego-btn--success" id="m-done">Tamam</button>
        </div>
      `;
      this.body.querySelectorAll('input[data-vol]').forEach((input) => {
        input.addEventListener('input', () => {
          const key = input.dataset.vol;
          const pct = Number(input.value);
          this.audio.setVolume(key, pct / 100);
          const out = this.body.querySelector(`[data-vol-val="${key}"]`);
          if (out) out.textContent = `%${pct}`;
        });
      });
      const openChaptersBtn = this.body.querySelector('#m-open-chapters');
      if (openChaptersBtn) {
        openChaptersBtn.onclick = () => this.showChapters(highestLevel);
      }
      const confirmSlot = this.body.querySelector('#reset-confirm-slot');
      this.body.querySelector('#m-reset').onclick = () => {
        if (confirmSlot.children.length) return;
        crossfadeElement(confirmSlot, () => {
          confirmSlot.innerHTML = `
            <div class="reset-confirm-box">
              <p>Tüm bölüm ilerlemen ve kayıtlı kodların silinecek. Emin misin?</p>
              <div class="reset-confirm-actions">
                <button type="button" class="lego-btn lego-btn--neutral" id="m-reset-cancel">Vazgeç</button>
                <button type="button" class="lego-btn lego-btn--danger" id="m-reset-yes">Evet, Sıfırla</button>
              </div>
            </div>
          `;
          confirmSlot.querySelector('#m-reset-cancel').onclick = () => {
            crossfadeElement(confirmSlot, () => {
              confirmSlot.innerHTML = '';
            }, { outMs: 140, inMs: 160 });
          };
          confirmSlot.querySelector('#m-reset-yes').onclick = () => {
            this.audio?.playPop();
            this.close();
            this.onResetSave?.();
          };
        }, { outMs: 80, inMs: 220 });
      };
      this.body.querySelector('#m-done').onclick = () => this.close();
      this._bindHeaderClose();
    });
  }
}
