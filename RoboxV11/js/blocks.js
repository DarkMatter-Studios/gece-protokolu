(function (R) {
  'use strict';
  const controls = ['repeat', 'if', 'else_if', 'else'];
  const BLOCK_DEFS = Object.fromEntries(
    Object.keys(R.labels).map((type) => [
      type,
      {
        hasBody: controls.includes(type),
        hasCount: type === 'repeat',
        hasCondition: ['if', 'else_if'].includes(type),
      },
    ])
  );
  const { icon, label } = R;
  let idCounter = 0,
    palette,
    workspace,
    level,
    changed,
    locked = false;
  let program = [],
    tab = 0,
    history = [],
    drag,
    slot,
    insertion,
    wsZoom = 1;
  const MIN_ZOOM = 0.5,
    MAX_ZOOM = 1.35;
  const activeTouches = new Map();
  let pinch = null;
  const $ = (id) => document.getElementById(id);
  const find = (id) => findContainerAndIndex(program, id, null);
  const kind = (type) => (controls.includes(type) ? 'logic' : type);
  const text = (value) =>
    String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const name = (type) => label(type, level);
  function nextId() {
    return 'blk_' + Date.now().toString(36) + '_' + idCounter++;
  }

  function normalizeCondition(cond) {
    if (cond && typeof cond === 'object') {
      return {
        left: cond.left != null ? String(cond.left) : '',
        op: cond.op != null ? String(cond.op) : '',
        right: cond.right != null ? String(cond.right) : '',
      };
    }
    return { left: '', op: '', right: '' };
  }

  function cloneAst(nodes) {
    if (!Array.isArray(nodes)) return [];
    return nodes.map(function (node) {
      const copy = {
        id: node.id || nextId(),
        type: node.type,
      };
      if (node.type === 'if' || node.type === 'else_if') {
        copy.condition = level.tests?.[node.type === 'if' ? 0 : 1] ?? normalizeCondition(node.condition);
      }
      if (node.type === 'repeat') {
        const parsed = parseInt(node.count, 10);
        copy.count = Number.isFinite(parsed) ? Math.max(2, Math.min(20, parsed)) : 2;
      }
      if (BLOCK_DEFS[node.type] && BLOCK_DEFS[node.type].hasBody) {
        copy.body = cloneAst(node.body || []);
      }
      return copy;
    });
  }

  function createBlockNode(type) {
    const def = BLOCK_DEFS[type];
    if (!def) return null;
    const node = { id: nextId(), type: type };
    if (def.hasCondition) {
      node.condition = level.tests?.[type === 'if' ? 0 : 1] ?? normalizeCondition();
    }
    if (def.hasCount) {
      node.count = 3;
    }
    if (def.hasBody) {
      node.body = [];
    }
    return node;
  }

  function findContainerAndIndex(nodes, blockId, parentId) {
    for (let i = 0; i < nodes.length; i++) {
      if (nodes[i].id === blockId) {
        return { container: nodes, index: i, node: nodes[i], parentId: parentId || null };
      }
      if (Array.isArray(nodes[i].body)) {
        const found = findContainerAndIndex(nodes[i].body, blockId, nodes[i].id);
        if (found) return found;
      }
    }
    return null;
  }

  function getContainerByParentId(parentId) {
    if (!parentId) return program;
    const found = findContainerAndIndex(program, parentId, null);
    if (found && Array.isArray(found.node.body)) {
      return found.node.body;
    }
    return null;
  }

  function isDescendant(ancestorId, targetParentId) {
    if (!ancestorId || !targetParentId) return false;
    if (ancestorId === targetParentId) return true;
    const found = findContainerAndIndex(program, ancestorId, null);
    if (!found || !Array.isArray(found.node.body)) return false;
    return Boolean(findContainerAndIndex(found.node.body, targetParentId, ancestorId));
  }

  function countNodes(nodes) {
    let total = 0;
    for (let i = 0; i < nodes.length; i++) {
      total += 1;
      if (Array.isArray(nodes[i].body)) {
        total += countNodes(nodes[i].body);
      }
    }
    return total;
  }

  function showPalette() {
    const tabs = [
      { label: 'Hareket', ic: 'move_forward' },
      { label: 'Kararlar', ic: 'if' },
      { label: 'Değerler', ic: 'target' },
    ];
    const count = level.allowedVars ? 3 : level.tests ? 2 : 1;
    $('library').querySelector('.bar').innerHTML =
      count === 1
        ? '<h2 class="palette-heading">' + icon('blocks') + 'Hareketler</h2>'
        : tabs
            .slice(0, count)
            .map(
              (t, i) =>
                '<button class="tab-btn" data-tab="' +
                i +
                '" aria-pressed="' +
                (tab === i) +
                '">' +
                icon(t.ic) +
                '<span>' +
                t.label +
                '</span></button>'
            )
            .join('');
    palette.replaceChildren();
    palette.classList.remove('dense');
    if (tab === 2) {
      for (const [values, k] of [
        [level.allowedVars, 'var'],
        [level.allowedOps, 'op'],
        [level.allowedValues, 'num'],
      ]) {
        const row = document.createElement('div');
        row.className = 'chips';
        for (const v of values) {
          const part = document.createElement('button');
          part.className = 'chip ' + k;
          part.dataset.kind = k;
          part.dataset.value = v;
          part.textContent = v;
          row.append(part);
        }
        palette.append(row);
      }
    } else {
      for (const type of level.allowedBlocks.filter((t) => +controls.includes(t) === tab)) {
        const button = document.createElement('button');
        button.dataset.type = type;
        button.className = 'piece ' + kind(type);
        button.innerHTML = icon(type) + '<span>' + name(type) + '</span>' + icon('grip');
        palette.append(button);
      }
      palette.classList.toggle('dense', palette.children.length > 3);
    }
    palette.scrollTop = 0;
  }
  function zone(parent, index, caption = '') {
    const selected = insertion?.parent === parent && insertion.index === index;
    return (
      '<button class="drop-zone ' +
      (caption ? 'empty ' : '') +
      (selected ? 'selected' : '') +
      '" data-parent="' +
      parent +
      '" data-index="' +
      index +
      '" aria-label="Buraya ekle">' +
      caption +
      '</button>'
    );
  }
  function expression(n) {
    if (!n.condition) return '';
    if (level.tests)
      return '<span class="preset">' + text(R.GameEngine.formatConditionLabel(n.condition)) + '</span>';
    return ['left', 'op', 'right']
      .map((k, i) => {
        const focus = slot?.id === n.id && slot.key === k;
        const val = n.condition[k];
        return (
          '<button class="expr-slot ' +
          (focus ? 'selected ' : '') +
          (val ? 'filled' : '') +
          '" data-slot="' +
          k +
          '">' +
          text(val || ['Değer', '?', 'Değer'][i]) +
          '</button>'
        );
      })
      .join('');
  }
  function list(nodes, parent = '') {
    let html = '';
    nodes.forEach((n, i) => {
      const type = n.type;
      html += zone(parent, i) + '<div class="node ' + kind(type) + '" data-id="' + n.id + '">';
      html +=
        '<div class="piece ' +
        kind(type) +
        '" data-type="' +
        type +
        '">' +
        icon(type) +
        '<span>' +
        name(type) +
        '</span>';
      if (type === 'repeat') {
        html +=
          '<button data-delta="-1" aria-label="Tekrarı azalt">−</button><b>' +
          n.count +
          '</b><button data-delta="1" aria-label="Tekrarı artır">+</button>';
      }
      html +=
        expression(n) +
        '<button class="remove" aria-label="Bloğu kaldır">' +
        icon('close') +
        '</button></div>';
      if (n.body) html += '<div class="body">' + list(n.body, n.id) + '</div><div class="tail"></div>';
      html += '</div>';
    });
    const caption = !parent ? '＋ Blok bırak' : nodes.length ? '' : '＋ Buraya ekle';
    return html + zone(parent, nodes.length, caption);
  }
  function applyZoom(nextZoom) {
    wsZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(nextZoom * 100) / 100));
    const stack = workspace?.querySelector('.stack');
    if (stack) {
      if (typeof CSS !== 'undefined' && CSS.supports && CSS.supports('zoom', '0.8')) {
        stack.style.zoom = String(wsZoom);
        stack.style.transform = '';
      } else {
        stack.style.transform = 'scale(' + wsZoom + ')';
        stack.style.transformOrigin = 'top left';
      }
    }
    const pill = $('btn-zoom-reset');
    if (pill) {
      pill.textContent = Math.round(wsZoom * 100) + '%';
      pill.classList.toggle('zoomed', Math.abs(wsZoom - 1) > 0.01);
    }
  }
  function showWorkspace() {
    const top = workspace.scrollTop;
    workspace.innerHTML =
      '<div class="stack"><div class="begin">' + icon('flag') + 'Başla</div>' + list(program) + '</div>';
    applyZoom(wsZoom);
    workspace.scrollTop = top;
    $('btn-undo').disabled = !history.length;
    $('btn-clear-code').disabled = !program.length;
    $('block-count').textContent = countNodes(program) + ' blok';
  }
  function clearTarget() {
    slot = null;
    insertion = null;
  }
  function remember() {
    history.push(cloneAst(program));
    if (history.length > 35) history.shift();
    clearTarget();
  }
  function commit(id) {
    showWorkspace();
    if (id)
      workspace
        .querySelector('[data-id="' + id + '"] > .piece')
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    changed();
  }
  function visit(nodes, callback) {
    for (const node of nodes) {
      if (callback(node)) return node;
      if (node.body) {
        const child = visit(node.body, callback);
        if (child) return child;
      }
    }
  }
  // else and else if can only join a chain at the same nesting depth.
  function canJoin(info, parent, at) {
    if (!['else', 'else_if'].includes(info.type)) return true;
    const nodes = getContainerByParentId(parent);
    if (!nodes) return false;
    const prev = nodes[at - 1],
      next = nodes[at];
    if (!['if', 'else_if'].includes(prev?.type)) return false;
    if (!next || next.id === info.id) return true;
    return info.type === 'else_if' || !['else', 'else_if'].includes(next.type);
  }
  function connect(info, target) {
    const parent = target?.parent || '';
    let at = target?.index ?? program.length;
    let body = getContainerByParentId(parent);
    const from = info.id && find(info.id);
    if (!body || isDescendant(info.id, parent)) return;
    if (!canJoin(info, parent, at))
      return R.App.notify('Önce bir if ekle. ' + name(info.type) + ' aynı hizaya bağlanır.');
    if (!from && countNodes(program) >= 45) return R.App.notify('En fazla 45 blok kullanabilirsin.');
    if (from && from.container === body && (at === from.index || at === from.index + 1)) return;
    remember();
    const n = from ? from.node : createBlockNode(info.type);
    if (from) {
      from.container.splice(from.index, 1);
      if (from.container === body && from.index < at) at--;
    }
    body.splice(at, 0, n);
    if (!from && n.condition && !level.tests) {
      slot = { id: n.id, key: 'left' };
      tab = 2;
      showPalette();
    }
    commit(n.id);
    if (!from && n.body && !n.condition?.left && level.tests) {
      workspace.querySelector('[data-id="' + n.id + '"] > .body')?.scrollIntoView({ block: 'nearest' });
    }
  }
  function autoTarget(type) {
    if (insertion) return insertion;
    if (['else', 'else_if'].includes(type)) {
      let last;
      visit(program, (n) => {
        if (['if', 'else_if'].includes(n.type)) {
          const { container, index, parentId } = find(n.id);
          if (canJoin({ type }, parentId, index + 1)) last = { parent: parentId, index: index + 1 };
        }
      });
      return last;
    }
    const empty = visit(program, (n) => n.body && !n.body.length);
    if (empty && (!controls.includes(type) || empty.type === 'repeat')) return { parent: empty.id, index: 0 };
  }
  function placeChip(info, where) {
    const keys = info.kind === 'op' ? ['op'] : ['left', 'right'];
    if (!where && slot && keys.includes(slot.key)) where = slot;
    if (!where) {
      const n = visit(program, (n) => n.condition && keys.some((k) => !n.condition[k]));
      if (n) where = { id: n.id, key: keys.find((k) => !n.condition[k]) };
    }
    const c = where && find(where.id)?.node.condition;
    if (!c || level.tests) return R.App.notify('Önce bir if ekle veya değiştireceğin yuvaya dokun.');
    remember();
    c[where.key] = info.value;
    const next = ['left', 'op', 'right'].find((k) => !c[k]);
    if (next) slot = { id: where.id, key: next };
    else {
      tab = 0;
      showPalette();
    }
    commit(where.id);
  }
  function chooseTab(i) {
    tab = i;
    showPalette();
  }
  function click(e) {
    const btn = e.target.closest('button');
    if (!btn || locked) return;
    const data = btn.dataset,
      id = btn.closest('.node')?.dataset.id;
    if (data.tab) return chooseTab(+data.tab);
    if (data.kind || data.type) {
      if (e.detail > 0) return;
      if (data.kind) return placeChip(data);
      return connect(data, autoTarget(data.type));
    }
    if (data.slot) {
      clearTarget();
      slot = { id, key: data.slot };
      chooseTab(2);
      showWorkspace();
    } else if (data.index) {
      const selected = btn.classList.contains('selected');
      clearTarget();
      if (!selected) insertion = { parent: data.parent, index: +data.index };
      showWorkspace();
    } else if (id) {
      const found = find(id);
      remember();
      if (data.delta) found.node.count = Math.min(20, Math.max(2, found.node.count + Number(data.delta)));
      else found.container.splice(found.index, 1);
      commit();
    }
  }
  function nearest(d) {
    const { left, right, top, bottom } = workspace.getBoundingClientRect();
    if (d.x < left - 8 || d.x > right + 8 || d.y < top - 8 || d.y > bottom + 8) return;
    let best,
      score = Infinity;
    for (const el of d.targets) {
      const box = el.getBoundingClientRect();
      if (box.bottom < top || box.top > bottom) continue;
      const dx = Math.max(box.left - d.x, d.x - box.right, 0);
      const dy = Math.abs(d.y - box.top - box.height / 2);
      let cost = dy + dx * 0.23;
      if (d.info.kind) {
        cost = Math.hypot(dx, dy);
        if (cost > 38) continue;
      } else {
        if (el.classList.contains('empty')) cost -= Math.min(13, box.height / 2);
        // Prevent jitter while an expanded drop-zone / logic block is open under the pointer
        if (el === d.target) cost -= 14;
      }
      if (cost < score) {
        best = el;
        score = cost;
      }
    }
    return best;
  }
  function setDragOpenNode(d, target) {
    const nextNode = target && !d.info.kind ? target.closest('.body')?.closest('.node.logic') || null : null;
    if (d.openNode === nextNode) return;
    d.openNode?.classList.remove('drag-open');
    nextNode?.classList.add('drag-open');
    d.openNode = nextNode;
  }
  function dragFrame() {
    const d = drag;
    if (!d?.ghost) return;
    const bounds = workspace.getBoundingClientRect();
    if (d.x >= bounds.left && d.x < bounds.right) {
      if (d.y < bounds.top + 21) workspace.scrollTop -= 6;
      if (d.y > bounds.bottom - 21) workspace.scrollTop += 6;
    }
    d.ghost.style.transform =
      'translate3d(' + round(d.x - d.offset) + 'px,' + round(d.y - d.height) + 'px,0)';
    const target = nearest(d);
    if (target !== d.target) {
      d.target?.classList.remove('snap');
      target?.classList.add('snap');
      d.target = target;
      setDragOpenNode(d, target);
    }
    d.raf = requestAnimationFrame(dragFrame);
  }
  const round = Math.round;
  function start(e) {
    if (pinch || activeTouches.size >= 2) return;
    const source = e.target.closest('.piece,.chip');
    if (!source || drag || locked || e.button !== 0 || !e.isPrimary || e.target.closest('.piece button'))
      return;
    const info = { ...source.dataset, id: source.closest('.node')?.dataset.id };
    drag = { source, info, pointer: e.pointerId, x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY };
    source.setPointerCapture(e.pointerId);
  }
  function move(e) {
    const d = drag;
    if (!d || e.pointerId !== d.pointer) return;
    d.x = e.clientX;
    d.y = e.clientY;
    if (d.ghost || Math.hypot(d.x - d.ox, d.y - d.oy) < 6) return;
    const box = d.source.getBoundingClientRect();
    d.ghost = d.source.cloneNode(true);
    d.ghost.classList.add('ghost');
    d.ghost.style.width = box.width + 'px';
    d.offset = Math.min(box.width * 0.65, d.ox - box.left);
    d.height = e.pointerType === 'touch' ? box.height + 14 : box.height / 2;
    d.source.classList.add('dragging');
    document.body.append(d.ghost);
    d.targets = [...workspace.querySelectorAll(d.info.kind ? '.expr-slot' : '.drop-zone')].filter((el) =>
      d.info.kind
        ? (el.dataset.slot === 'op') === (d.info.kind === 'op')
        : !isDescendant(d.info.id, el.dataset.parent) && canJoin(d.info, el.dataset.parent, +el.dataset.index)
    );
    dragFrame();
  }
  function cancel() {
    if (!drag) return;
    cancelAnimationFrame(drag.raf);
    drag.source.classList.remove('dragging');
    drag.target?.classList.remove('snap');
    drag.openNode?.classList.remove('drag-open');
    drag.ghost?.remove();
    drag = null;
  }
  function release(e) {
    const d = drag;
    if (!d || e.pointerId !== d.pointer) return;
    const target = d.ghost && nearest({ ...d, x: e.clientX, y: e.clientY });
    cancel();
    // Dispatch once on pointerup. Some mobile browsers omit the first click after a drag.

    if (!d.ghost) return click({ target: d.source });
    if (!target) {
      if (!d.targets.length && ['else', 'else_if'].includes(d.info.type))
        R.App.notify('Önce bir if ekle. ' + name(d.info.type) + ' aynı hizaya bağlanır.');
      return;
    }
    if (d.info.kind) placeChip(d.info, { id: target.closest('.node').dataset.id, key: target.dataset.slot });
    else connect(d.info, { parent: target.dataset.parent, index: +target.dataset.index });
  }

  R.BlockWorkspace = {
    init(p, w, onChange) {
      palette = p;
      workspace = w;
      changed = onChange;
      for (const area of [$('library'), workspace]) {
        area.addEventListener('pointerdown', start);
        area.addEventListener('click', click);
      }
      // Mouse wheel zoom inside workspace (bounded between MIN_ZOOM and MAX_ZOOM)
      workspace.addEventListener(
        'wheel',
        (e) => {
          if (locked) return;
          e.preventDefault();
          const step = e.deltaY < 0 ? 0.07 : -0.07;
          applyZoom(wsZoom + step);
        },
        { passive: false }
      );
      // Two-finger pinch-to-zoom inside workspace
      const touchDist = () => {
        const pts = [...activeTouches.values()];
        return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      };
      workspace.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'touch') return;
        activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activeTouches.size === 2) {
          cancel();
          pinch = { startDist: Math.max(10, touchDist()), startZoom: wsZoom };
        }
      });
      workspace.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'touch' || !activeTouches.has(e.pointerId)) return;
        activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pinch && activeTouches.size === 2) {
          const ratio = touchDist() / pinch.startDist;
          applyZoom(pinch.startZoom * ratio);
        }
      });
      const endTouch = (e) => {
        if (!activeTouches.has(e.pointerId)) return;
        activeTouches.delete(e.pointerId);
        if (activeTouches.size < 2) pinch = null;
      };
      window.addEventListener('pointerup', endTouch);
      window.addEventListener('pointercancel', endTouch);
      $('btn-zoom-reset')?.addEventListener('click', () => applyZoom(1));
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', release);
      window.addEventListener('pointercancel', cancel);
      window.addEventListener('blur', cancel);
      $('btn-clear-code').onclick = () => {
        if (!locked) {
          remember();
          program = [];
          chooseTab(0);
          commit();
        }
      };
      $('btn-undo').onclick = () => {
        if (!locked && history.length) {
          clearTarget();
          program = history.pop();
          commit();
        }
      };
    },
    loadLevel(l) {
      cancel();
      level = l;
      history = [];
      clearTarget();
      tab = 0;
      program = cloneAst(level.starterCode);
      showPalette();
      showWorkspace();
      workspace.scrollTop = 0;
    },
    lock(value) {
      cancel();
      locked = value;
      $('library').inert = workspace.inert = value;
      $('btn-undo').disabled = value || !history.length;
      $('btn-clear-code').disabled = value || !program.length;
    },
    getProgram: () => cloneAst(program),
    setProgram(ast) {
      remember();
      program = cloneAst(ast);
      commit();
    },
    getBlockCount: () => countNodes(program),
    highlightBlock(id, status, decisions = []) {
      workspace.querySelectorAll('.tested').forEach(el => el.classList.remove('tested','passed'));
      for (const decision of decisions) {
        const branch = workspace.querySelector('[data-id="' + decision.id + '"] > .piece');
        if (!branch) continue;
        branch.classList.add('tested');
        branch.classList.toggle('passed', decision.passed);
      }
      workspace.querySelector('.marked')?.classList.remove('marked', 'bad', 'good');
      if (!id) return;
      const el = workspace.querySelector('[data-id="' + id + '"] > .piece');
      if (!el) return;
      el.classList.add('marked', status || 'good');
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    },
  };
})(window.Robox);
