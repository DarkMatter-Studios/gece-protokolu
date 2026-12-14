import { ICONS, roboxHeadSvg } from './icons.js';
import { crossfadeElement } from './transition.js';

export class RoboxAssistant {
  constructor(rootEl, { audio, overlays, onHint, onToggleLesson }) {
    this.root = rootEl;
    this.audio = audio;
    this.overlays = overlays;
    this.onHint = onHint;
    this.onToggleLesson = onToggleLesson;
    this.open = false;
    this.unread = false;
    this.mood = 'idle';
    this.title = 'ROBOX';
    this.objective = '';
    this.message = '';
    this.lessonActive = false;

    this._renderShell();
    this._bind();
  }

  _renderShell() {
    this.root.innerHTML = `
      <button type="button" class="assistant-fab" id="assistant-fab" data-mood="idle" aria-expanded="false" aria-label="Robox asistanını aç">
        <span class="assistant-face" id="assistant-face">${roboxHeadSvg('idle')}</span>
        <span class="assistant-dot" id="assistant-dot" hidden></span>
      </button>
      <section class="assistant-popover" id="assistant-popover" hidden aria-label="Robox iletişim paneli">
        <header class="assistant-head">
          <div>
            <strong id="assistant-title">ROBOX</strong>
            <small id="assistant-obj"></small>
          </div>
          <button type="button" class="icon-btn-sm" id="assistant-close" aria-label="Kapat">${ICONS.close}</button>
        </header>
        <p class="assistant-msg" id="assistant-msg" aria-live="polite"></p>
        <div class="assistant-actions">
          <button type="button" class="lego-btn lego-btn--warning" id="assistant-hint">${ICONS.hint}<span>İpucu</span></button>
          <button type="button" class="lego-btn lego-btn--secondary" id="assistant-lesson">${ICONS.lesson}<span>Blok Dersi</span></button>
        </div>
      </section>
    `;
    this.fab = this.root.querySelector('#assistant-fab');
    this.faceEl = this.root.querySelector('#assistant-face');
    this.dotEl = this.root.querySelector('#assistant-dot');
    this.pop = this.root.querySelector('#assistant-popover');
    this.titleEl = this.root.querySelector('#assistant-title');
    this.objEl = this.root.querySelector('#assistant-obj');
    this.msgEl = this.root.querySelector('#assistant-msg');
    this.hintBtn = this.root.querySelector('#assistant-hint');
    this.lessonBtn = this.root.querySelector('#assistant-lesson');
    this.closeBtn = this.root.querySelector('#assistant-close');
  }

  _bind() {
    this.fab.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setOpen(!this.open);
    });
    this.closeBtn.addEventListener('click', () => this.setOpen(false));
    this.hintBtn.addEventListener('click', () => {
      this.audio?.playTick();
      this.onHint?.();
    });
    this.lessonBtn.addEventListener('click', () => {
      this.audio?.playTick();
      this.onToggleLesson?.();
    });
    document.addEventListener('pointerdown', (e) => {
      if (this.open && !this.root.contains(e.target)) {
        this.setOpen(false);
      }
    });
  }

  setOpen(next, silent = false) {
    const want = Boolean(next);
    clearTimeout(this._closeTimer);
    this._closeTimer = null;
    if (want) {
      this.overlays?.open('assistant', () => this.setOpen(false, true));
    } else {
      this.overlays?.notifyClosed('assistant');
    }
    this.open = want;
    this.fab.setAttribute('aria-expanded', String(this.open));
    const reduced = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    if (this.open) {
      this.pop.hidden = false;
      this.pop.classList.remove('is-closing');
      void this.pop.offsetWidth;
      this.pop.classList.add('is-open');
      this.unread = false;
      this.dotEl.hidden = true;
    } else if (!this.pop.hidden) {
      if (reduced) {
        this.pop.classList.remove('is-open', 'is-closing');
        this.pop.hidden = true;
      } else {
        this.pop.classList.remove('is-open');
        this.pop.classList.add('is-closing');
        this._closeTimer = setTimeout(() => {
          this._closeTimer = null;
          if (!this.open) {
            this.pop.classList.remove('is-closing');
            this.pop.hidden = true;
          }
        }, 200);
      }
    }
    if (!silent) this.audio?.playWhoosh(this.open);
  }

  setContext({ title, objective, lessonActive }) {
    if (title !== undefined) this.titleEl.textContent = title;
    if (objective !== undefined) this.objEl.textContent = objective;
    if (lessonActive !== undefined) {
      this.lessonActive = lessonActive;
      this.lessonBtn.innerHTML = lessonActive
        ? `${ICONS.returnIcon}<span>Göreve Dön</span>`
        : `${ICONS.lesson}<span>Blok Dersi</span>`;
    }
  }

  say(text, mood = 'idle', autoOpen = false) {
    const normalizedMood = mood === 'bonk' || mood === 'alert' ? 'error' : mood === 'excited' ? 'happy' : mood;
    const changed = this.message !== text;
    this.message = text;
    this.mood = normalizedMood;
    if (this.open && changed && this.msgEl.textContent) {
      crossfadeElement(this.msgEl, () => {
        this.msgEl.textContent = text;
      }, { outMs: 120, inMs: 180 });
    } else {
      this.msgEl.textContent = text;
    }
    this.faceEl.innerHTML = roboxHeadSvg(normalizedMood);
    this.fab.dataset.mood = normalizedMood;
    if (autoOpen) {
      this.setOpen(true, true);
    } else if (!this.open) {
      this.unread = true;
      this.dotEl.hidden = false;
    }
  }
}
