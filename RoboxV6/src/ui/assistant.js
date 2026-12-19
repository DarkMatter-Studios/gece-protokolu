import { ICONS, roboxHeadSvg } from './icons.js';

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
        <p class="assistant-goal" id="assistant-goal" hidden></p>
        <p class="assistant-rule-note" id="assistant-rule-note" hidden>Her adımda bu kural tekrar uygulanır</p>
        <div class="assistant-actions">
          <button type="button" class="lego-btn lego-btn--warning" id="assistant-hint">${ICONS.hint}<span>İpucu</span></button>
          <button type="button" class="lego-btn lego-btn--secondary" id="assistant-lesson">${ICONS.lesson}<span>Sinyal Okulu</span></button>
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
    this.goalEl = this.root.querySelector('#assistant-goal');
    this.ruleNoteEl = this.root.querySelector('#assistant-rule-note');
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
    if (want) {
      this.overlays?.open('assistant', () => this.setOpen(false, true));
    } else {
      this.overlays?.notifyClosed('assistant');
    }
    this.open = want;
    this.pop.hidden = !this.open;
    this.fab.setAttribute('aria-expanded', String(this.open));
    if (this.open) {
      this.unread = false;
      this.dotEl.hidden = true;
    }
    if (!silent) this.audio?.playWhoosh(this.open);
  }

  setContext({ title, objective, goal, stepRule, lessonActive }) {
    if (title !== undefined) this.titleEl.textContent = title;
    if (objective !== undefined) this.objEl.textContent = objective;
    if (goal !== undefined && this.goalEl) {
      this.goalEl.textContent = goal ? `Hedef: ${goal}` : '';
      this.goalEl.hidden = !goal;
    }
    if (stepRule !== undefined && this.ruleNoteEl) {
      this.ruleNoteEl.hidden = !stepRule;
    }
    if (lessonActive !== undefined) {
      this.lessonActive = lessonActive;
      this.lessonBtn.innerHTML = lessonActive
        ? `${ICONS.returnIcon}<span>Göreve Dön</span>`
        : `${ICONS.lesson}<span>Sinyal Okulu</span>`;
    }
  }

  say(text, mood = 'idle', autoOpen = false) {
    const normalizedMood = mood === 'bonk' || mood === 'alert' ? 'error' : mood === 'excited' ? 'happy' : mood;
    this.message = text;
    this.mood = normalizedMood;
    this.msgEl.textContent = text;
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
