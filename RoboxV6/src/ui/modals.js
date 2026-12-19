import { CHAPTERS } from '../core/engine.js';
import { ICONS } from './icons.js';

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

    this.dialog.addEventListener('click', (e) => {
      if (e.target === this.dialog) this.close();
    });
    this.dialog.addEventListener('close', () => {
      const id = this.currentId;
      this.currentId = null;
      if (id) this.overlays?.notifyClosed(id);
    });
  }

  _openModal(id) {
    this.overlays?.open(id, () => this.close());
    this.currentId = id;
    this.dialog.dataset.modalId = id;
    if (!this.dialog.open) this.dialog.showModal();
  }

  close() {
    if (this.dialog.open) this.dialog.close();
    if (this.currentId) {
      const id = this.currentId;
      this.currentId = null;
      this.overlays?.notifyClosed(id);
    }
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
    this._openModal('message');
  }

  showChapters(highestLevel) {
    this.body.innerHTML = `
      ${this._modalHeader('Bölümler')}
      <p class="modal-copy">Açık olan bölümlerden birini seçip doğrudan başlayabilirsin.</p>
      <div class="chapter-pills">
        ${CHAPTERS
          .map((ch, idx) => {
            const unlocked = idx <= highestLevel;
            const sub = ch.partName ? `${ch.subtitle} • ${ch.partName}` : ch.subtitle;
            return `
            <button type="button" class="lego-btn ${unlocked ? 'lego-btn--secondary' : 'lego-btn--neutral'} chapter-card-btn" data-ch="${idx}" ${unlocked ? '' : 'disabled'}>
              <span class="chapter-card-meta">
                <strong>${ch.title}</strong>
                <span class="chapter-card-sub">${sub}</span>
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
    this._openModal('chapters');
  }

  showVictory(levelIndex, stats, onNext, onReplay) {
    const chapter = CHAPTERS[levelIndex] || CHAPTERS[0];
    const isFinal = levelIndex === CHAPTERS.length - 1;
    const durationSec = Math.max(1, Math.round(stats.chapterDurationSec || 1));
    const heading = isFinal
      ? 'ROBOX — Sistem Onarıldı'
      : chapter.partName
        ? `${chapter.partName} Takıldı`
        : `${chapter.title} Tamamlandı`;
    this.body.innerHTML = `
      ${this._modalHeader(heading)}
      <div class="victory-badge">${isFinal ? ICONS.sparkle : ICONS.wrench}</div>
      <p class="modal-copy">“${chapter.memory || chapter.successMessage}”</p>
      <dl class="stats-grid">
        <div><dt>Deneme</dt><dd>${stats.runs}</dd></div>
        <div><dt>Blok</dt><dd>${stats.blocksUsed ?? stats.blocks}</dd></div>
        <div><dt>Hata</dt><dd>${stats.errors}</dd></div>
        <div><dt>Süre</dt><dd>${durationSec} sn</dd></div>
        <div><dt>Koşul</dt><dd>${stats.ifs ?? 0}</dd></div>
        <div><dt>İlerleme</dt><dd>${levelIndex + 1}/${CHAPTERS.length}</dd></div>
      </dl>
      <div class="modal-actions">
        <button type="button" class="lego-btn lego-btn--neutral" id="m-close">Kapat</button>
        <button type="button" class="lego-btn lego-btn--success" id="m-next">
          <span>${isFinal ? 'Yeniden Oyna' : 'Sonraki Bölüm'}</span>${ICONS.arrowRight}
        </button>
      </div>
    `;
    this.body.querySelector('#m-next').onclick = () => {
      this.close();
      isFinal ? onReplay?.() : onNext?.();
    };
    this.body.querySelector('#m-close').onclick = () => this.close();
    this._bindHeaderClose();
    this._openModal('victory');
  }

  showSettings(highestLevel, { includeChapters = true } = {}) {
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
        confirmSlot.innerHTML = '';
      };
      confirmSlot.querySelector('#m-reset-yes').onclick = () => {
        this.audio?.playPop();
        this.close();
        this.onResetSave?.();
      };
    };
    this.body.querySelector('#m-done').onclick = () => this.close();
    this._bindHeaderClose();
    this._openModal('settings');
  }
}
