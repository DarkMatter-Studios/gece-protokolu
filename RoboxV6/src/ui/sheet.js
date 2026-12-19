export class CodingSheet {
  constructor(sheetEl, handleEl, { onChange, audio }) {
    this.el = sheetEl;
    this.handle = handleEl;
    this.onChange = onChange;
    this.audio = audio;

    this.state = 'half'; // portrait: collapsed | half | expanded; landscape: collapsed | open | expanded
    this.isLandscape = this._detectLandscape();
    this._drag = null;

    this._bindEvents();
    this.applyState(this.isLandscape ? 'open' : 'half', true);
  }

  _detectLandscape() {
    return window.innerWidth >= 900 || (window.innerWidth > window.innerHeight && window.innerWidth >= 560);
  }

  _notify() {
    const rect = this.el.getBoundingClientRect();
    this.onChange?.({
      isLandscape: this.isLandscape,
      sheetState: this.state,
      sheetWidth: rect.width,
      sheetHeight: rect.height
    });
  }

  _bindEvents() {
    const onResize = () => {
      const next = this._detectLandscape();
      if (next !== this.isLandscape) {
        this.isLandscape = next;
        this.applyState(this.isLandscape ? 'open' : 'half', true);
      } else {
        this._notify();
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', () => setTimeout(onResize, 120));

    this.handle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this._drag = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        moved: false
      };
      try {
        this.handle.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    });

    this.handle.addEventListener('pointermove', (e) => {
      if (!this._drag || this._drag.id !== e.pointerId) return;
      this._drag.lastX = e.clientX;
      this._drag.lastY = e.clientY;
      if (Math.hypot(e.clientX - this._drag.startX, e.clientY - this._drag.startY) > 10) {
        this._drag.moved = true;
      }
    });

    const endDrag = (e) => {
      if (!this._drag || this._drag.id !== e.pointerId) return;
      const d = this._drag;
      this._drag = null;

      if (!d.moved) {
        this.cycle();
        return;
      }

      if (this.isLandscape) {
        const dx = d.lastX - d.startX;
        if (dx > 36) this.setState(this.state === 'expanded' ? 'open' : 'collapsed');
        else if (dx < -36) this.setState(this.state === 'collapsed' ? 'open' : 'expanded');
      } else {
        const dy = d.lastY - d.startY;
        if (dy < -36) this.setState(this.state === 'collapsed' ? 'half' : 'expanded');
        else if (dy > 36) this.setState(this.state === 'expanded' ? 'half' : 'collapsed');
      }
    };

    this.handle.addEventListener('pointerup', endDrag);
    this.handle.addEventListener('pointercancel', endDrag);
  }

  cycle() {
    if (this.isLandscape) {
      const order = ['open', 'expanded', 'collapsed'];
      const next = order[(order.indexOf(this.state) + 1) % order.length];
      this.setState(next);
    } else {
      const order = ['half', 'expanded', 'collapsed'];
      const next = order[(order.indexOf(this.state) + 1) % order.length];
      this.setState(next);
    }
  }

  setState(next, silent = false) {
    if (this.state === next && !silent) return;
    this.applyState(next, silent);
  }

  applyState(next, silent = false) {
    const opening = next !== 'collapsed';
    this.state = next;
    this.el.dataset.layout = this.isLandscape ? 'side' : 'bottom';
    this.el.dataset.state = next;
    document.body.dataset.layout = this.isLandscape ? 'side' : 'bottom';
    document.body.dataset.sheet = next;
    if (!silent) this.audio?.playWhoosh(opening);
    this._notify();
    setTimeout(() => this._notify(), 380);
  }

  collapseForRun() {
    if (!this.isLandscape || window.innerHeight <= 540) {
      this.setState('collapsed');
    }
  }

  openForEdit() {
    this.setState(this.isLandscape ? 'open' : 'half');
  }
}
