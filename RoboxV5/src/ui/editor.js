import { actions, controls, isAxis, sensors } from '../core/engine.js';
import { lessons } from '../core/training.js';
import { crossfadeElement } from './transition.js';

const clone = (o) => JSON.parse(JSON.stringify(o));
const uid = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

export const CATEGORIES = {
  Hareket: ['x', 'y', 'right', 'left', 'go', 'back', 'wait'],
  İşlem: ['collect', 'scan', 'interact', 'push', 'pull', 'power', 'open', 'repair'],
  Kontrol: controls,
  Sensör: Object.keys(sensors),
  Sayı: [-1, 1, 2, 3, 4, 5, 6, 7, 8, 9]
};

export const CATEGORY_KIND = {
  Hareket: 'motion',
  İşlem: 'action',
  Kontrol: 'control',
  Sensör: 'sensor',
  Sayı: 'number'
};

export function blockKind(k) {
  if (typeof k === 'number') return 'number';
  if (Object.hasOwn(sensors, k)) return 'sensor';
  if (controls.includes(k)) return 'control';
  if (['x', 'y', 'go', 'back', 'right', 'left', 'go', 'back', 'wait'].includes(k)) return 'motion';
  return 'action';
}

export function blockLabel(k) {
  return actions[k] || sensors[k] || String(k);
}

export function socketType(k) {
  if (isAxis(k) || k === 'for') return 'number';
  if (k === 'if' || k === 'else if') return 'sensor';
  return null;
}

function makeStudsEl() {
  const s = document.createElement('span');
  s.className = 'lego-studs';
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<i></i><i></i>';
  return s;
}

export class LegoEditor {
  constructor(dom, { audio, onChange, getContext }) {
    this.dom = dom;
    this.audio = audio;
    this.onChange = onChange;
    this.getContext = getContext;

    this.program = [];
    this.undoStack = [];
    this.redoStack = [];
    this.category = 'Hareket';
    this.picked = null; // { key } or { nodeId }
    this.activeNodeId = null;
    this.activeBadge = '';
    this.errorNodeId = null;
    this.locked = false;
    this.drag = null;

    this._bindWorkspacePointer();
  }

  setProgram(seq, silent = false) {
    this.program = clone(seq || []);
    this.undoStack = [];
    this.redoStack = [];
    this.picked = null;
    this.activeNodeId = null;
    this.errorNodeId = null;
    this.render();
    if (!silent) this.onChange?.(this.program);
  }

  setLocked(locked) {
    this.locked = locked;
    this.render();
  }

  setExecutionState(nodeId, badge = '', isError = false) {
    this.activeNodeId = isError ? null : nodeId;
    this.activeBadge = badge;
    this.errorNodeId = isError ? nodeId : null;
    this._syncHighlights();
  }

  clearExecutionState() {
    this.activeNodeId = null;
    this.activeBadge = '';
    this.errorNodeId = null;
    this._syncHighlights();
  }

  _walk(fn, seq = this.program) {
    for (const n of seq) {
      fn(n, seq);
      if (n.body) this._walk(fn, n.body);
    }
  }

  _findNode(id) {
    let hit = null;
    this._walk((n, s) => {
      if (n.id === id) hit = { n, s };
    });
    return hit;
  }

  _group(parentId) {
    return parentId ? this._findNode(parentId)?.n.body : this.program;
  }

  _markUndo() {
    this.undoStack.push(clone(this.program));
    if (this.undoStack.length > 40) this.undoStack.shift();
    this.redoStack = [];
  }

  undo(isRedo = false) {
    if (this.locked) return;
    const from = isRedo ? this.redoStack : this.undoStack;
    const to = isRedo ? this.undoStack : this.redoStack;
    if (!from.length) return;
    to.push(clone(this.program));
    this.program = from.pop();
    this.picked = null;
    this.audio?.playPop();
    this.render();
    this.onChange?.(this.program);
  }

  clear() {
    if (this.locked || !this.program.length) return;
    this._markUndo();
    this.program = [];
    this.picked = null;
    this.audio?.playPop();
    this.render();
    this.onChange?.(this.program);
  }

  _isUnlocked(k) {
    const { levelIndex, lessonIndex } = this.getContext();
    if (lessonIndex !== null) {
      return lessons[lessonIndex].keys.includes(k);
    }
    if(k==='leftPath'&&levelIndex!==3)return false;
    if(levelIndex!==1&&levelIndex!==3&&['relay','lockedDoor'].includes(k))return false;
    if (levelIndex === 0 && ['push', 'pull', 'power', 'open', 'repair'].includes(k)) return false;
    if (k === 'repair' && levelIndex < 4) return false;
    return true;
  }

  _insertKeyAt(key, parentId, index) {
    if (this.locked) return false;
    const kind = blockKind(key);
    if (kind === 'number' || kind === 'sensor') return false;
    const seq = this._group(parentId);
    if (!seq) return false;
    this._markUndo();
    const node = {
      id: uid(),
      k: key,
      arg: isAxis(key) ? 1 : key === 'for' ? 3 : null,
      body: controls.includes(key) ? [] : undefined
    };
    seq.splice(index, 0, node);
    this.picked = null;
    this.audio?.playSnap();
    this.render();
    this.onChange?.(this.program);
    return true;
  }

  _assignArg(nodeId, key) {
    if (this.locked) return false;
    const hit = this._findNode(nodeId);
    if (!hit) return false;
    const needed = socketType(hit.n.k);
    if (needed !== blockKind(key)) return false;
    if (isAxis(hit.n.k) && key !== -1 && key !== 1) return false;
    if (hit.n.k === 'for' && (key < 1 || key > 9)) return false;
    this._markUndo();
    hit.n.arg = key;
    this.picked = null;
    this.audio?.playSnap();
    this.render();
    this.onChange?.(this.program);
    return true;
  }

  _removeNode(nodeId) {
    if (this.locked) return;
    const hit = this._findNode(nodeId);
    if (!hit) return;
    this._markUndo();
    const idx = hit.s.indexOf(hit.n);
    if (idx >= 0) hit.s.splice(idx, 1);
    this.picked = null;
    this.audio?.playPop();
    this.render();
    this.onChange?.(this.program);
  }

  _moveNode(nodeId, parentId, index) {
    if (this.locked) return false;
    const hit = this._findNode(nodeId);
    if (!hit) return false;
    let insideSelf = false;
    if (parentId) {
      if (parentId === nodeId) insideSelf = true;
      else if (hit.n.body) {
        this._walk((child) => {
          if (child.id === parentId) insideSelf = true;
        }, hit.n.body);
      }
    }
    if (insideSelf) return false;
    const targetSeq = this._group(parentId);
    if (!targetSeq) return false;
    this._markUndo();
    const oldIdx = hit.s.indexOf(hit.n);
    hit.s.splice(oldIdx, 1);
    const adjIndex = hit.s === targetSeq && oldIdx < index ? index - 1 : index;
    targetSeq.splice(Math.max(0, adjIndex), 0, hit.n);
    this.picked = null;
    this.audio?.playSnap();
    this.render();
    this.onChange?.(this.program);
    return true;
  }

  _renderCategoryTabs(container, availableCats) {
    if (!container) return;
    container.replaceChildren();
    for (const cat of availableCats) {
      const kind = CATEGORY_KIND[cat] || 'motion';
      const b = document.createElement('button');
      b.type = 'button';
      b.role = 'tab';
      b.ariaSelected = String(cat === this.category);
      b.className = `cat-tab cat-kind-${kind} ${cat === this.category ? 'is-active' : ''}`;
      b.dataset.cat = cat;
      b.innerHTML = `<i class="cat-dot" aria-hidden="true"></i><span class="cat-name">${({Hareket:'move',Kontrol:'if / for',Sayı:'123'})[cat] || cat}</span>`;
      b.onclick = () => {
        if (this.category === cat) return;
        this.category = cat;
        this.picked = null;
        this.audio?.playTick();
        const available = Object.keys(CATEGORIES).filter((c) =>
          CATEGORIES[c].some((k) => this._isUnlocked(k))
        );
        this._renderCategoryTabs(this.dom.tabsEl, available);
        this._renderCategoryTabs(this.dom.portraitTabsEl, available);
        crossfadeElement(this.dom.paletteEl, () => this.render(), { outMs: 120, inMs: 180 });
      };
      container.append(b);
    }
  }

  render() {
    const { tabsEl, portraitTabsEl, paletteEl, treeEl, countEl, undoBtn, redoBtn } = this.dom;

    // All unlocked categories for the current chapter/lesson are simultaneously visible
    const availableCats = Object.keys(CATEGORIES).filter((cat) =>
      CATEGORIES[cat].some((k) => this._isUnlocked(k))
    );
    if (!availableCats.includes(this.category)) this.category = availableCats[0] || 'Hareket';

    this._renderCategoryTabs(tabsEl, availableCats);
    this._renderCategoryTabs(portraitTabsEl, availableCats);

    // Vertical Scratch-style Toolbox Lego bricks
    paletteEl.replaceChildren();
    paletteEl.dataset.catKind = CATEGORY_KIND[this.category] || 'motion';
    for (const k of CATEGORIES[this.category].filter((x) => this._isUnlocked(x))) {
      const kind = blockKind(k);
      const isBrick = kind !== 'number' && kind !== 'sensor';
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `lego-chip brick-${kind} ${isBrick ? 'has-studs' : ''} ${this.picked?.key === k ? 'is-picked' : ''}`;
      chip.dataset.key = JSON.stringify(k);
      chip.disabled = this.locked;
      if (isBrick) chip.append(makeStudsEl());
      const lbl = document.createElement('span');
      lbl.className = 'chip-label';
      lbl.textContent = blockLabel(k);
      chip.append(lbl);

      chip.onclick = () => {
        if (this.locked || this.drag?.moved) return;
        // Quick-tap ergonomics: double-tap a statement brick to append directly to root
        if (this.picked?.key === k && isBrick) {
          this._insertKeyAt(k, '', this.program.length);
          return;
        }
        this.picked = this.picked?.key === k ? null : { key: k };
        this.audio?.playTick();
        this.render();
      };
      paletteEl.append(chip);
    }

    // Interlocking Lego program tree
    treeEl.replaceChildren();
    this._renderGroup(treeEl, this.program, '');

    let total = 0;
    this._walk(() => total++);
    if (countEl) countEl.textContent = `${total} blok`;
    if (undoBtn) undoBtn.disabled = !this.undoStack.length || this.locked;
    if (redoBtn) redoBtn.disabled = !this.redoStack.length || this.locked;
    this._syncHighlights();
  }

  _renderGroup(container, seq, parentId) {
    const pickingStatement =
      this.picked &&
      (this.picked.nodeId || (blockKind(this.picked.key) !== 'number' && blockKind(this.picked.key) !== 'sensor'));

    for (let i = 0; i <= seq.length; i++) {
      const isEnd = i === seq.length;
      const slot = document.createElement('button');
      slot.type = 'button';
      slot.className = `lego-slot ${isEnd ? 'is-end' : 'is-mid'} ${pickingStatement ? 'is-ready' : ''}`;
      slot.dataset.dropType = 'slot';
      slot.dataset.parent = parentId;
      slot.dataset.index = String(i);
      slot.textContent = isEnd
        ? seq.length
          ? '+ Komut ekle'
          : parentId
            ? '+ İçine komut ekle'
            : '+ İlk komutu ekle'
        : '';
      slot.onclick = () => {
        if (this.locked || !this.picked) return;
        if (this.picked.key !== undefined) this._insertKeyAt(this.picked.key, parentId, i);
        else if (this.picked.nodeId) this._moveNode(this.picked.nodeId, parentId, i);
      };
      container.append(slot);

      if (isEnd) break;

      const node = seq[i];
      const kind = blockKind(node.k);
      const isCtrl = controls.includes(node.k);
      const wrap = document.createElement('div');
      wrap.className = `lego-node brick-${kind} ${isCtrl ? 'is-cwrap' : ''} ${i > 0 ? 'is-stacked' : ''}`;
      wrap.dataset.nodeId = node.id;

      const head = document.createElement('div');
      head.className = 'lego-head has-studs';
      head.dataset.dragNode = node.id;
      head.append(makeStudsEl());

      const title = document.createElement('span');
      title.className = 'lego-title';
      title.textContent = blockLabel(node.k);
      head.append(title);

      const sock = socketType(node.k);
      if (sock) {
        const argBtn = document.createElement('button');
        argBtn.type = 'button';
        const compatiblePick = this.picked?.key !== undefined && blockKind(this.picked.key) === sock;
        argBtn.className = `lego-socket socket-${sock} ${node.arg !== null && node.arg !== undefined ? 'is-filled' : ''} ${compatiblePick ? 'is-ready' : ''}`;
        argBtn.dataset.dropType = 'socket';
        argBtn.dataset.nodeId = node.id;
        argBtn.dataset.socketType = sock;
        argBtn.textContent =
          node.arg !== null && node.arg !== undefined
            ? blockLabel(node.arg)
            : sock === 'sensor'
              ? 'sensör?'
              : '123';
        argBtn.onclick = (e) => {
          e.stopPropagation();
          if (this.locked) return;
          if (this.picked?.key !== undefined) {
            this._assignArg(node.id, this.picked.key);
            return;
          }
          // Tap-to-cycle convenience on axis or for loop
          if (isAxis(node.k)) {
            this._assignArg(node.id, node.arg === 1 ? -1 : 1);
          } else if (node.k === 'for') {
            this._assignArg(node.id, ((node.arg || 0) % 9) + 1);
          } else {
            this.category = 'Sensör';
            this.audio?.playTick();
            this.render();
          }
        };
        head.append(argBtn);
      }

      const badge = document.createElement('span');
      badge.className = 'lego-badge';
      badge.dataset.badgeFor = node.id;
      head.append(badge);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'lego-del';
      del.textContent = '×';
      del.setAttribute('aria-label', 'Bloğu sil');
      del.onclick = (e) => {
        e.stopPropagation();
        this._removeNode(node.id);
      };
      head.append(del);

      wrap.append(head);

      if (isCtrl) {
        const body = document.createElement('div');
        body.className = 'lego-cbody';
        this._renderGroup(body, node.body || [], node.id);
        wrap.append(body);
        const foot = document.createElement('div');
        foot.className = 'lego-cfoot';
        foot.append(makeStudsEl());
        wrap.append(foot);
      }

      container.append(wrap);
    }
  }

  _syncHighlights() {
    this.dom.treeEl.querySelectorAll('.lego-node').forEach((el) => {
      const id = el.dataset.nodeId;
      el.classList.toggle('is-running', id === this.activeNodeId);
      el.classList.toggle('is-error', id === this.errorNodeId);
    });
    this.dom.treeEl.querySelectorAll('[data-badge-for]').forEach((b) => {
      b.textContent = b.dataset.badgeFor === this.activeNodeId ? this.activeBadge : '';
    });
  }

  _bindWorkspacePointer() {
    const scope = this.dom.panelEl;
    scope.addEventListener('pointerdown', (e) => {
      if (this.locked || e.button !== 0) return;
      const chip = e.target.closest('.lego-chip');
      const nodeHead = !chip && !e.target.closest('button') ? e.target.closest('[data-drag-node]') : null;
      if (!chip && !nodeHead) return;
      this.drag = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
        key: chip ? JSON.parse(chip.dataset.key) : undefined,
        nodeId: nodeHead ? nodeHead.dataset.dragNode : undefined,
        el: chip || nodeHead,
        ghost: null,
        target: null
      };
    });

    window.addEventListener('pointermove', (e) => {
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 8) {
        d.moved = true;
        const g = d.el.cloneNode(true);
        g.classList.add('lego-ghost');
        document.body.append(g);
        d.ghost = g;
        this.dom.treeEl.classList.add('is-dragging');
      }
      if (!d.moved) return;
      e.preventDefault();
      d.ghost.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%) rotate(-1.5deg) scale(1.04)`;

      d.ghost.style.display = 'none';
      const under = document.elementFromPoint(e.clientX, e.clientY);
      d.ghost.style.display = '';
      const drop = under?.closest('[data-drop-type]');
      let valid = false;
      if (drop) {
        const dt = drop.dataset.dropType;
        if (dt === 'socket' && d.key !== undefined) {
          valid = blockKind(d.key) === drop.dataset.socketType;
        } else if (dt === 'slot') {
          valid = d.nodeId !== undefined || (blockKind(d.key) !== 'number' && blockKind(d.key) !== 'sensor');
        }
      }
      const nextTarget = valid ? drop : null;
      if (d.target !== nextTarget) {
        d.target?.classList.remove('is-snap-hover');
        d.target = nextTarget;
        d.target?.classList.add('is-snap-hover');
      }
    });

    const endDrag = (e) => {
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      this.drag = null;
      this.dom.treeEl.classList.remove('is-dragging');
      if (d.ghost) d.ghost.remove();
      if (d.target) {
        d.target.classList.remove('is-snap-hover');
        if (e.type !== 'pointercancel') {
          if (d.target.dataset.dropType === 'socket' && d.key !== undefined) {
            this._assignArg(d.target.dataset.nodeId, d.key);
          } else if (d.target.dataset.dropType === 'slot') {
            const p = d.target.dataset.parent;
            const idx = Number(d.target.dataset.index);
            if (d.key !== undefined) this._insertKeyAt(d.key, p, idx);
            else if (d.nodeId) this._moveNode(d.nodeId, p, idx);
          }
        }
      }
    };

    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
  }
}
