import { ACTIONS, CONTROLS, SENSORS, createBlock } from '../core/engine.js';

const clone = (o) => JSON.parse(JSON.stringify(o));

const ACTION_COLOR_KIND = {
  ilerle: 'motion',
  etkiles: 'action',
  as: 'motion',
  bekle: 'action'
};

function makeStudsEl() {
  const s = document.createElement('span');
  s.className = 'lego-studs';
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<i></i><i></i>';
  return s;
}

function getActionMeta(actionId) {
  return ACTIONS[actionId] || { id: actionId, label: `${actionId}()`, shortLabel: actionId };
}

function getControlMeta(type) {
  return CONTROLS[type] || { id: type, label: type, shortLabel: type, needsCondition: false };
}

function getSensorMeta(sensorId) {
  return SENSORS[sensorId] || { id: sensorId, label: `${sensorId}()`, shortLabel: sensorId };
}

function isControlNode(node) {
  return node && (node.type === 'if' || node.type === 'elseIf' || node.type === 'else');
}

function normalizeProgram(ast) {
  if (!Array.isArray(ast)) return [];
  const result = [];
  for (const raw of ast) {
    if (!raw || typeof raw !== 'object') continue;
    if (raw.type === 'action' && Object.hasOwn(ACTIONS, raw.action)) {
      result.push(createBlock(raw.action, { id: raw.id }));
    } else if (raw.type === 'if' || raw.type === 'elseIf') {
      const cond =
        raw.condition && Object.hasOwn(SENSORS, raw.condition.sensor)
          ? { sensor: raw.condition.sensor, negate: Boolean(raw.condition.negate) }
          : null;
      result.push(
        createBlock(raw.type, {
          id: raw.id,
          condition: cond,
          body: normalizeProgram(raw.body)
        })
      );
    } else if (raw.type === 'else') {
      result.push(
        createBlock('else', {
          id: raw.id,
          body: normalizeProgram(raw.body)
        })
      );
    }
  }
  return result;
}

export class LegoEditor {
  constructor(dom, { audio, onChange, onHintFeedback } = {}) {
    this.dom = dom;
    this.audio = audio;
    this.onChange = onChange;
    this.onHintFeedback = onHintFeedback;

    this.chapter = null;
    this.program = [];
    this.undoStack = [];
    this.redoStack = [];
    this.locked = false;

    this.highlight = {
      blockId: null,
      status: null, // 'running' | 'error' | 'ok' | 'sensor'
      badge: ''
    };

    this.drag = null;
    this.dropIndicatorEl = document.createElement('div');
    this.dropIndicatorEl.className = 'lego-drop-indicator';
    this.dropIndicatorEl.setAttribute('aria-hidden', 'true');

    this._bindPointerEvents();
  }

  setChapter(chapter) {
    this.chapter = chapter || null;
    if (this.dom.stepRuleBannerEl) {
      this.dom.stepRuleBannerEl.hidden = this.chapter?.mode !== 'stepRule';
    }
    this.render();
  }

  getProgram() {
    return clone(this.program);
  }

  setProgram(ast, silent = false) {
    this.program = normalizeProgram(ast);
    this.undoStack = [];
    this.redoStack = [];
    this.clearHighlight();
    this.render();
    if (!silent) this.onChange?.(this.getProgram());
  }

  setLocked(locked) {
    this.locked = Boolean(locked);
    if (this.locked && this.drag) {
      this._cancelDrag();
    }
    this.render();
  }

  highlightBlock(blockId, status = 'running', badge = '') {
    this.highlight = { blockId: blockId || null, status: blockId ? status : null, badge: badge || '' };
    this._syncHighlights();
  }

  clearHighlight() {
    this.highlight = { blockId: null, status: null, badge: '' };
    this._syncHighlights();
  }

  getBlockCount() {
    let total = 0;
    this._walk(() => {
      total += 1;
    });
    return total;
  }

  _walk(fn, seq = this.program) {
    for (const n of seq) {
      fn(n, seq);
      if (Array.isArray(n.body)) this._walk(fn, n.body);
    }
  }

  _findNode(id) {
    let hit = null;
    this._walk((n, s) => {
      if (n.id === id) hit = { n, s };
    });
    return hit;
  }

  _getGroup(parentId) {
    if (!parentId) return this.program;
    const hit = this._findNode(parentId);
    return hit && Array.isArray(hit.n.body) ? hit.n.body : null;
  }

  _isDescendantOf(candidateParentId, ancestorId) {
    if (!candidateParentId || !ancestorId) return false;
    if (candidateParentId === ancestorId) return true;
    const hit = this._findNode(ancestorId);
    if (!hit || !Array.isArray(hit.n.body)) return false;
    let found = false;
    this._walk((child) => {
      if (child.id === candidateParentId) found = true;
    }, hit.n.body);
    return found;
  }

  _markUndo() {
    this.undoStack.push(clone(this.program));
    if (this.undoStack.length > 50) this.undoStack.shift();
    this.redoStack = [];
  }

  undo() {
    if (this.locked || !this.undoStack.length) return;
    this.redoStack.push(clone(this.program));
    this.program = this.undoStack.pop();
    this.clearHighlight();
    this.audio?.playPop();
    this.render();
    this.onChange?.(this.getProgram());
  }

  redo() {
    if (this.locked || !this.redoStack.length) return;
    this.undoStack.push(clone(this.program));
    this.program = this.redoStack.pop();
    this.clearHighlight();
    this.audio?.playSnap();
    this.render();
    this.onChange?.(this.getProgram());
  }

  clear() {
    if (this.locked || !this.program.length) return;
    this._markUndo();
    this.program = [];
    this.clearHighlight();
    this.audio?.playPop();
    this.render();
    this.onChange?.(this.getProgram());
  }

  _insertNewBlock(kind, parentId, index) {
    if (this.locked) return false;
    const seq = this._getGroup(parentId);
    if (!seq) return false;
    this._markUndo();
    const block = createBlock(kind);
    const clamped = Math.max(0, Math.min(seq.length, index));
    seq.splice(clamped, 0, block);
    this.clearHighlight();
    this.audio?.playSnap();
    this.render();
    this.onChange?.(this.getProgram());
    return true;
  }

  _moveExistingBlock(nodeId, parentId, index) {
    if (this.locked) return false;
    const hit = this._findNode(nodeId);
    if (!hit) return false;
    if (this._isDescendantOf(parentId, nodeId)) return false;
    const targetSeq = this._getGroup(parentId);
    if (!targetSeq) return false;

    const oldIdx = hit.s.indexOf(hit.n);
    if (oldIdx < 0) return false;

    const adjIndex = hit.s === targetSeq && oldIdx < index ? index - 1 : index;
    const clamped = Math.max(0, Math.min(targetSeq.length, adjIndex));
    if (hit.s === targetSeq && oldIdx === clamped) return false;

    this._markUndo();
    hit.s.splice(oldIdx, 1);
    targetSeq.splice(clamped, 0, hit.n);
    this.clearHighlight();
    this.audio?.playSnap();
    this.render();
    this.onChange?.(this.getProgram());
    return true;
  }

  _removeNode(nodeId) {
    if (this.locked) return false;
    const hit = this._findNode(nodeId);
    if (!hit) return false;
    const idx = hit.s.indexOf(hit.n);
    if (idx < 0) return false;
    this._markUndo();
    hit.s.splice(idx, 1);
    this.clearHighlight();
    this.audio?.playPop();
    this.render();
    this.onChange?.(this.getProgram());
    return true;
  }

  _assignSensor(nodeId, sensorId) {
    if (this.locked || !Object.hasOwn(SENSORS, sensorId)) return false;
    const hit = this._findNode(nodeId);
    if (!hit || (hit.n.type !== 'if' && hit.n.type !== 'elseIf')) return false;
    this._markUndo();
    const prevNeg = hit.n.condition?.sensor === sensorId ? Boolean(hit.n.condition.negate) : false;
    hit.n.condition = { sensor: sensorId, negate: prevNeg };
    this.clearHighlight();
    this.audio?.playSnap();
    this.render();
    this.onChange?.(this.getProgram());
    return true;
  }

  _toggleNegation(nodeId) {
    if (this.locked || !this.chapter?.unlocked?.allowNegation) return false;
    const hit = this._findNode(nodeId);
    if (!hit || !hit.n.condition) return false;
    this._markUndo();
    hit.n.condition = {
      sensor: hit.n.condition.sensor,
      negate: !hit.n.condition.negate
    };
    this.clearHighlight();
    this.audio?.playTick();
    this.render();
    this.onChange?.(this.getProgram());
    return true;
  }

  _tapAddFromPalette(category, kind) {
    if (this.locked) return;
    if (category === 'sensor') {
      // Fill the first empty condition socket; fallback to last condition block
      let emptyTarget = null;
      let lastCondTarget = null;
      this._walk((n) => {
        if (n.type === 'if' || n.type === 'elseIf') {
          if (!n.condition && !emptyTarget) emptyTarget = n.id;
          lastCondTarget = n.id;
        }
      });
      const targetId = emptyTarget || lastCondTarget;
      if (targetId) {
        this._assignSensor(targetId, kind);
      } else {
        this.audio?.playPop();
        this.onHintFeedback?.('Önce çalışma alanına bir if bloğu ekle, sonra sensörü koşul yuvasına bırak.');
      }
      return;
    }

    this._insertNewBlock(kind, '', this.program.length);
  }

  render() {
    const { tabsEl, portraitTabsEl, paletteEl, treeEl, countEl, undoBtn, redoBtn, clearBtn } = this.dom;

    // Zero hidden tabs: hide legacy tab containers so all unlocked groups are directly visible
    if (tabsEl) {
      tabsEl.replaceChildren();
      tabsEl.hidden = true;
    }
    if (portraitTabsEl) {
      portraitTabsEl.replaceChildren();
      portraitTabsEl.hidden = true;
    }

    this._renderPalette(paletteEl);

    treeEl.replaceChildren();
    if (this.program.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'lego-empty-dropzone';
      empty.innerHTML =
        '<strong>Çalışma Alanı Boş</strong><span>Soldaki Lego bloklarını buraya sürükle veya dokunarak ekle.</span>';
      treeEl.append(empty);
    } else {
      this._renderSequence(treeEl, this.program, '');
    }

    const total = this.getBlockCount();
    if (countEl) countEl.textContent = `${total} blok`;
    if (undoBtn) undoBtn.disabled = !this.undoStack.length || this.locked;
    if (redoBtn) redoBtn.disabled = !this.redoStack.length || this.locked;
    if (clearBtn) clearBtn.disabled = total === 0 || this.locked;

    this._syncHighlights();
  }

  _renderPalette(paletteEl) {
    if (!paletteEl) return;
    paletteEl.replaceChildren();

    const unlocked = this.chapter?.unlocked || {
      actions: ['ilerle', 'etkiles'],
      sensors: [],
      controls: [],
      allowNegation: false
    };

    const groups = [
      {
        title: 'Eylem',
        kind: 'action',
        items: (unlocked.actions || []).filter((id) => Object.hasOwn(ACTIONS, id)).map((id) => ({
          id,
          label: getActionMeta(id).label,
          title: getActionMeta(id).description,
          colorClass: `brick-${ACTION_COLOR_KIND[id] || 'action'}`,
          category: 'action',
          hasStuds: true
        }))
      },
      {
        title: 'Kontrol',
        kind: 'control',
        items: (unlocked.controls || []).filter((id) => Object.hasOwn(CONTROLS, id)).map((id) => ({
          id,
          label: getControlMeta(id).label,
          title: getControlMeta(id).description,
          colorClass: 'brick-control',
          category: 'control',
          hasStuds: true
        }))
      },
      {
        title: 'Sensör',
        kind: 'sensor',
        items: (unlocked.sensors || []).filter((id) => Object.hasOwn(SENSORS, id)).map((id) => ({
          id,
          label: getSensorMeta(id).label,
          title: getSensorMeta(id).description,
          colorClass: 'brick-sensor',
          category: 'sensor',
          hasStuds: false
        }))
      }
    ];

    for (const group of groups) {
      if (!group.items.length) continue;

      const sec = document.createElement('div');
      sec.className = `palette-group palette-group--${group.kind}`;

      const heading = document.createElement('div');
      heading.className = 'palette-group-title';
      heading.textContent = group.title;
      sec.append(heading);

      const list = document.createElement('div');
      list.className = 'palette-group-list';

      for (const item of group.items) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `lego-chip ${item.colorClass} ${item.hasStuds ? 'has-studs' : ''}`;
        chip.dataset.paletteKind = item.id;
        chip.dataset.paletteCategory = item.category;
        chip.title = item.title || item.label;
        chip.disabled = this.locked;

        if (item.hasStuds) chip.append(makeStudsEl());
        const lbl = document.createElement('span');
        lbl.className = 'chip-label';
        lbl.textContent = item.label;
        chip.append(lbl);

        list.append(chip);
      }

      sec.append(list);
      paletteEl.append(sec);
    }
  }

  _renderSequence(container, seq, parentId) {
    const allowNeg = Boolean(this.chapter?.unlocked?.allowNegation);

    seq.forEach((node, idx) => {
      const isCtrl = isControlNode(node);
      const colorKind = isCtrl
        ? 'control'
        : ACTION_COLOR_KIND[node.action] || 'action';

      const wrap = document.createElement('div');
      wrap.className = `lego-node brick-${colorKind} ${isCtrl ? 'is-cwrap' : ''} ${idx > 0 ? 'is-stacked' : ''}`;
      wrap.dataset.nodeId = node.id;
      wrap.dataset.parentId = parentId;

      const head = document.createElement('div');
      head.className = 'lego-head has-studs';
      head.dataset.dragNode = node.id;
      head.append(makeStudsEl());

      const title = document.createElement('span');
      title.className = 'lego-title';
      title.textContent = isCtrl ? getControlMeta(node.type).label : getActionMeta(node.action).label;
      head.append(title);

      if (isCtrl && getControlMeta(node.type).needsCondition) {
        const condWrap = document.createElement('div');
        condWrap.className = 'lego-cond-wrap';

        if (node.condition && allowNeg) {
          const negBtn = document.createElement('button');
          negBtn.type = 'button';
          negBtn.className = `lego-neg-toggle ${node.condition.negate ? 'is-active' : ''}`;
          negBtn.textContent = '!';
          negBtn.title = node.condition.negate ? 'Değil (!) aktif — kapatmak için dokun' : 'Değil (!) ekle';
          negBtn.setAttribute('aria-label', 'Koşulu tersine çevir');
          negBtn.setAttribute('aria-pressed', String(Boolean(node.condition.negate)));
          negBtn.disabled = this.locked;
          negBtn.onclick = (e) => {
            e.stopPropagation();
            this._toggleNegation(node.id);
          };
          condWrap.append(negBtn);
        }

        const sock = document.createElement('div');
        sock.className = `lego-socket lego-cond-socket socket-sensor ${node.condition ? 'is-filled' : ''}`;
        sock.dataset.condNodeId = node.id;
        if (node.condition) {
          const sLabel = getSensorMeta(node.condition.sensor).label;
          sock.textContent = node.condition.negate ? `!${sLabel}` : sLabel;
        } else {
          sock.textContent = 'sensör bırak';
        }
        condWrap.append(sock);
        head.append(condWrap);
      }

      const badge = document.createElement('span');
      badge.className = 'lego-badge';
      badge.dataset.badgeFor = node.id;
      head.append(badge);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'lego-del';
      del.textContent = '×';
      del.title = 'Bloğu sil';
      del.setAttribute('aria-label', 'Bloğu sil');
      del.disabled = this.locked;
      del.onclick = (e) => {
        e.stopPropagation();
        this._removeNode(node.id);
      };
      head.append(del);

      wrap.append(head);

      if (isCtrl) {
        const body = document.createElement('div');
        body.className = 'lego-cbody lego-c-body';
        body.dataset.bodyParentId = node.id;

        if (!node.body || node.body.length === 0) {
          const hint = document.createElement('div');
          hint.className = 'lego-c-empty';
          hint.textContent = 'Komutu buraya bırak';
          body.append(hint);
        } else {
          this._renderSequence(body, node.body, node.id);
        }

        wrap.append(body);

        const foot = document.createElement('div');
        foot.className = 'lego-cfoot';
        foot.append(makeStudsEl());
        wrap.append(foot);
      }

      container.append(wrap);
    });
  }

  _syncHighlights() {
    if (!this.dom.treeEl) return;
    const { blockId, status, badge } = this.highlight;
    this.dom.treeEl.querySelectorAll('.lego-node').forEach((el) => {
      const id = el.dataset.nodeId;
      const match = Boolean(blockId && id === blockId);
      el.classList.toggle('is-running', match && (status === 'running' || status === 'sensor' || status === 'ok'));
      el.classList.toggle('is-error', match && status === 'error');
    });
    this.dom.treeEl.querySelectorAll('[data-badge-for]').forEach((b) => {
      b.textContent = blockId && b.dataset.badgeFor === blockId ? badge : '';
    });
  }

  /* =========================================================================
     DIRECT DROP-ANYWHERE POINTER-EVENT DRAG & DROP (ZERO DEPENDENCIES)
     ========================================================================= */

  _bindPointerEvents() {
    const scope = this.dom.panelEl;
    if (!scope) return;

    scope.addEventListener('pointerdown', (e) => {
      if (this.locked || e.button !== 0) return;

      // Ignore clicks on small action buttons inside bricks (delete, negation toggle)
      if (e.target.closest('.lego-del, .lego-neg-toggle')) return;

      const chip = e.target.closest('.lego-chip');
      const nodeHead = !chip ? e.target.closest('[data-drag-node]') : null;
      if (!chip && !nodeHead) return;

      const source = chip ? 'palette' : 'workspace';
      const category = chip ? chip.dataset.paletteCategory : 'workspace';
      const kind = chip ? chip.dataset.paletteKind : null;
      const nodeId = nodeHead ? nodeHead.dataset.dragNode : null;

      this.drag = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
        source,
        category,
        kind,
        nodeId,
        originEl: chip || nodeHead,
        sourceNodeEl: nodeHead ? nodeHead.closest('.lego-node') : null,
        ghost: null,
        dropPlan: null // { mode: 'insert'|'move'|'sensor'|'delete', ... }
      };
    });

    window.addEventListener('pointermove', (e) => {
      const d = this.drag;
      if (!d || d.pointerId !== e.pointerId) return;

      const dist = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);
      if (!d.moved && dist >= 6) {
        this._beginDragVisuals(d);
      }
      if (!d.moved) return;

      e.preventDefault();
      d.ghost.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%) scale(1.04) rotate(-1.2deg)`;

      this._updateDropTarget(d, e.clientX, e.clientY);
    }, { passive: false });

    const finishPointer = (e) => {
      const d = this.drag;
      if (!d || d.pointerId !== e.pointerId) return;
      this.drag = null;

      if (!d.moved) {
        // Quick tap (< 6px): Tap-to-Add fallback for palette bricks
        if (e.type !== 'pointercancel' && d.source === 'palette') {
          this._tapAddFromPalette(d.category, d.kind);
        }
        return;
      }

      const plan = d.dropPlan;
      this._cleanupDragVisuals(d);

      if (e.type === 'pointercancel' || !plan) return;

      if (plan.mode === 'delete' && d.nodeId) {
        this._removeNode(d.nodeId);
      } else if (plan.mode === 'sensor' && plan.nodeId && d.kind) {
        this._assignSensor(plan.nodeId, d.kind);
      } else if (plan.mode === 'insert' && d.kind) {
        this._insertNewBlock(d.kind, plan.parentId, plan.index);
      } else if (plan.mode === 'move' && d.nodeId) {
        this._moveExistingBlock(d.nodeId, plan.parentId, plan.index);
      }
    };

    window.addEventListener('pointerup', finishPointer);
    window.addEventListener('pointercancel', finishPointer);
  }

  _beginDragVisuals(d) {
    d.moved = true;
    const g = d.originEl.cloneNode(true);
    g.classList.add('lego-ghost');
    g.style.width = `${Math.min(240, Math.max(110, d.originEl.getBoundingClientRect().width))}px`;
    document.body.append(g);
    d.ghost = g;

    if (d.sourceNodeEl) {
      d.sourceNodeEl.classList.add('is-drag-source');
    }
    this.dom.workspaceEl?.classList.add('is-drag-active');
    this.dom.treeEl?.classList.add('is-dragging');
    this.audio?.playTick();
  }

  _cleanupDragVisuals(d) {
    if (d?.ghost) d.ghost.remove();
    if (d?.sourceNodeEl) d.sourceNodeEl.classList.remove('is-drag-source');
    this.dropIndicatorEl.remove();
    this.dom.workspaceEl?.classList.remove('is-drag-active', 'is-drop-ready');
    this.dom.treeEl?.classList.remove('is-dragging');
    this.dom.toolboxEl?.classList.remove('is-delete-hover');
    this.dom.treeEl?.querySelectorAll('.lego-cond-socket.is-snap-hover').forEach((el) => {
      el.classList.remove('is-snap-hover');
    });
    this.dom.treeEl?.querySelectorAll('.lego-c-body.is-body-hover').forEach((el) => {
      el.classList.remove('is-body-hover');
    });
  }

  _cancelDrag() {
    if (!this.drag) return;
    const d = this.drag;
    this.drag = null;
    this._cleanupDragVisuals(d);
  }

  _updateDropTarget(d, clientX, clientY) {
    const { workspaceEl, treeEl, toolboxEl } = this.dom;
    if (!workspaceEl || !treeEl) return;

    // Clear previous hover cues
    toolboxEl?.classList.remove('is-delete-hover');
    workspaceEl.classList.remove('is-drop-ready');
    treeEl.querySelectorAll('.lego-cond-socket.is-snap-hover').forEach((el) => el.classList.remove('is-snap-hover'));
    treeEl.querySelectorAll('.lego-c-body.is-body-hover').forEach((el) => el.classList.remove('is-body-hover'));

    // 1. Delete by dragging a workspace brick back over the left toolbox
    if (d.source === 'workspace' && toolboxEl) {
      const tbRect = toolboxEl.getBoundingClientRect();
      if (
        clientX >= tbRect.left - 8 &&
        clientX <= tbRect.right + 8 &&
        clientY >= tbRect.top - 8 &&
        clientY <= tbRect.bottom + 8
      ) {
        this.dropIndicatorEl.remove();
        toolboxEl.classList.add('is-delete-hover');
        d.dropPlan = { mode: 'delete' };
        return;
      }
    }

    // 2. Direct drop ANYWHERE inside #lego-workspace (generous 18px outer tolerance)
    const wsRect = workspaceEl.getBoundingClientRect();
    const insideWorkspace =
      clientX >= wsRect.left - 18 &&
      clientX <= wsRect.right + 18 &&
      clientY >= wsRect.top - 18 &&
      clientY <= wsRect.bottom + 18;

    if (!insideWorkspace) {
      this.dropIndicatorEl.remove();
      d.dropPlan = null;
      return;
    }

    workspaceEl.classList.add('is-drop-ready');

    // 2a. Sensor drag -> snap to nearest hovered or closest .lego-cond-socket
    if (d.category === 'sensor') {
      this.dropIndicatorEl.remove();
      const sockets = Array.from(treeEl.querySelectorAll('.lego-cond-socket'));
      if (!sockets.length) {
        d.dropPlan = null;
        return;
      }

      let bestSocket = null;
      let bestScore = Infinity;

      for (const sock of sockets) {
        const r = sock.getBoundingClientRect();
        const directHit =
          clientX >= r.left - 14 &&
          clientX <= r.right + 14 &&
          clientY >= r.top - 12 &&
          clientY <= r.bottom + 12;

        const cx = (r.left + r.right) / 2;
        const cy = (r.top + r.bottom) / 2;
        let dist = Math.hypot(clientX - cx, clientY - cy);

        // Strong preference for direct hit; slight bonus for empty sockets
        if (directHit) dist *= 0.15;
        if (!sock.classList.contains('is-filled')) dist *= 0.85;

        if (dist < bestScore) {
          bestScore = dist;
          bestSocket = sock;
        }
      }

      if (bestSocket) {
        bestSocket.classList.add('is-snap-hover');
        d.dropPlan = { mode: 'sensor', nodeId: bestSocket.dataset.condNodeId };
      } else {
        d.dropPlan = null;
      }
      return;
    }

    // 2b. Action or Control brick -> check if inside any valid .lego-c-body, else root #lego-tree
    const bodies = Array.from(treeEl.querySelectorAll('.lego-c-body'));
    let targetContainer = treeEl;
    let targetParentId = '';
    let deepestArea = Infinity;

    for (const bodyEl of bodies) {
      const parentId = bodyEl.dataset.bodyParentId;
      if (d.nodeId && this._isDescendantOf(parentId, d.nodeId)) continue;

      const r = bodyEl.getBoundingClientRect();
      if (
        clientX >= r.left - 4 &&
        clientX <= r.right + 12 &&
        clientY >= r.top - 6 &&
        clientY <= r.bottom + 6
      ) {
        const area = r.width * r.height;
        if (area <= deepestArea) {
          deepestArea = area;
          targetContainer = bodyEl;
          targetParentId = parentId;
        }
      }
    }

    if (targetParentId) {
      targetContainer.classList.add('is-body-hover');
    }

    // Compute closest child index inside targetContainer using child midpoints
    const directChildren = Array.from(targetContainer.children).filter((el) =>
      el.classList.contains('lego-node')
    );

    let insertIndex = directChildren.length;
    for (let i = 0; i < directChildren.length; i++) {
      const r = directChildren[i].getBoundingClientRect();
      const midY = (r.top + r.bottom) / 2;
      if (clientY < midY) {
        insertIndex = i;
        break;
      }
    }

    // Place the glowing magnetic drop indicator at the exact insertion point
    if (insertIndex < directChildren.length) {
      targetContainer.insertBefore(this.dropIndicatorEl, directChildren[insertIndex]);
    } else {
      targetContainer.append(this.dropIndicatorEl);
    }

    d.dropPlan = {
      mode: d.source === 'palette' ? 'insert' : 'move',
      parentId: targetParentId,
      index: insertIndex
    };
  }
}

export { LegoEditor as Editor };
