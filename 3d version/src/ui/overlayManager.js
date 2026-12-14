/**
 * Centralized single-overlay manager.
 * Guarantees that at most ONE overlay (Assistant popover, Settings, Chapters,
 * Signal School Lesson, or Victory modal) is ever open at any time.
 */
export class OverlayManager {
  constructor() {
    this.active = null; // { id: string, close: () => void }
    this._onKeyDown = (e) => {
      if (e.key === 'Escape' && this.active) {
        e.preventDefault();
        this.closeAll();
      }
    };
    window.addEventListener('keydown', this._onKeyDown);
  }

  open(id, closeFn) {
    if (this.active && this.active.id !== id) {
      const prev = this.active;
      this.active = null;
      prev.close?.();
    }
    this.active = { id, close: closeFn };
  }

  notifyClosed(id) {
    if (this.active && this.active.id === id) {
      this.active = null;
    }
  }

  closeAll() {
    if (!this.active) return;
    const prev = this.active;
    this.active = null;
    prev.close?.();
  }

  isOpen(id) {
    return this.active?.id === id;
  }
}
