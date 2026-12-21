// One interpreter for the run and step buttons. A stack frame owns its if chain.
(function (R) {
  'use strict';
  let level, state, context;
  const { label, labels } = R;
  const copy = (s) => ({ ...s, items: [...s.items], heat: { ...s.heat } });
  function initial(l) {
    return { levelId: l.id, x: 0, bag: 0, key: false, open: false, items: [...l.path], heat: { ...l.heat } };
  }
  function loadLevel(l) {
    level = l;
    context = null;
    state = initial(l);
    return copy(state);
  }

  function format(c) {
    return typeof c === 'string' ? labels[c] : [c.left, c.op, c.right].join(' ');
  }
  function operand(v) {
    if (v === 'Isı') return state.heat[state.x + 1] ?? 5;
    if (v === 'Çanta') return state.bag;
    return Number(v);
  }
  function evaluateCondition(c) {
    if (c === 'front_hazard') return state.items[state.x + 1] === 'S';
    if (c === 'on_crystal') return state.items[state.x] === 'C';
    if (c === 'has_key') return state.key;
    if (!c?.left || !c.op || !c.right) return false;
    const left = operand(c.left),
      right = operand(c.right);
    switch (c.op) {
      case '>':
        return left > right;
      case '<':
        return left < right;
      case '==':
        return left === right;
      default:
        return false;
    }
  }

  // Report the actual offending block before starting, including in skipped branches.
  function validate(ast) {
    const present = new Set();
    function visit(nodes) {
      let previous;
      for (const n of nodes) {
        const fail = (message) => ({ id: n.id, message });
        present.add(n.type);
        if (!level.allowedBlocks.includes(n.type)) return fail('Bu blok bu görevde kullanılamıyor.');
        if (['else', 'else_if'].includes(n.type) && !['if', 'else_if'].includes(previous)) {
          return fail(labels[n.type] + ' bloğunu if veya else if bloğunun hemen altına bağla.');
        }
        if (['if', 'else_if'].includes(n.type)) {
          const c = n.condition;
          if (level.tests) {
            const expected = level.tests[n.type === 'if' ? 0 : 1];
            if (format(c || {}) !== format(expected)) return fail('Hazır koşulu kullan.');
          } else {
            const numbers = [...level.allowedVars, ...level.allowedValues];
            if (
              !numbers.includes(c?.left) ||
              !level.allowedOps.includes(c?.op) ||
              !numbers.includes(c?.right)
            ) {
              return fail('Koşulun üç yuvasını da doldur. İşaret ortada olmalı.');
            }
          }
        }
        if (['if', 'else_if', 'else', 'repeat'].includes(n.type)) {
          if (!n.body?.length) return fail(labels[n.type] + ' bloğunun içine bir eylem ekle.');
          if (n.type === 'repeat' && (!Number.isInteger(n.count) || n.count < 2 || n.count > 20))
            return fail('Tekrar sayısı 2 ile 20 arasında olmalı.');
          const problem = visit(n.body);
          if (problem) return problem;
        }
        previous = n.type;
      }
    }
    if (!ast.length) return { message: 'Başla bloğunun altına bir blok ekle.' };
    const problem = visit(ast);
    if (problem) return problem;
    const missing = level.needs.find((type) => !present.has(type));
    if (missing) return { message: 'Bu görevde ' + labels[missing] + ' bloğunu da kullan.' };
  }

  function executeAction(type, frame) {
    const x = state.x,
      front = x + 1,
      cell = state.items[front];
    const hot = state.heat[front] > level.hot,
      cold = state.heat[front] < level.cold;
    const fail = (message) => ({ error: message, motion: 'bump' });
    switch (type) {
      case 'collect':
        if (!'CK'.includes(state.items[x]))
          return fail('Önce ' + (level.key ? 'anahtarın' : 'kristalin') + ' olduğu taşa gel.');
        if (level.key) state.key = true;
        else state.bag++;
        state.items[x] = '.';
        return {
          motion: 'collect',
          message: level.key ? 'Anahtar alındı' : 'Çantadaki kristal sayısı ' + state.bag,
        };
      case 'open_door':
        if (cell !== 'D' || state.open) return fail('Kapının hemen önünde durduğunda kapıyı açabilirsin.');
        if (level.key ? !state.key : state.bag < level.cost)
          return fail('Kilit için önce ' + (level.key ? 'anahtarı' : level.cost + ' kristali') + ' topla.');
        if (!frame.branch) return fail('Kapıyı açmadan önce çantanı if ile kontrol et.');
        if (!level.key && !frame.operands?.includes('Çanta'))
          return fail('Kapıyı açarken Çanta değişkenini kontrol et.');
        state.open = true;
        return { motion: 'open', message: 'Kapı açıldı' };
      case 'cool':
      case 'warm':
        if (type === 'cool' ? !hot : !cold)
          return fail(
            'Öndeki taşın ısısı ' +
              operand('Isı') +
              '. ' +
              (type === 'cool' ? 'Yalnızca 7’nin üstünde soğut.' : 'Yalnızca 3’ün altında ısıt.')
          );
        state.heat[front] = 5;
        return { motion: type, message: 'Taşın ısısı 5 oldu' };
      case 'jump_over':
        if (cell !== 'S' && !hot && !cold)
          return fail('Öndeki taş güvenli. Yalnızca tehlikenin hemen önünde zıpla.');
        if (level.id > 1 && !frame.branch) return fail('Zıpla bloğunu koşulun içine yerleştir.');
        state.x += 2;
        return { motion: 'jump', message: 'Engel aşıldı' };
      case 'move_forward':
        if (cell === 'D' && !state.open)
          return fail('Kapı kilitli. İlerlemeden önce koşulu ve Kapıyı aç bloğunu kontrol et.');
        if (cell === 'S') return fail('Önde diken var. Bir adım önce zıplamayı dene.');
        if (hot || cold)
          return fail(
            'Öndeki taşın ısısı ' +
              operand('Isı') +
              '. ' +
              (level.cold && level.hot
                ? hot
                  ? 'Önce taşı soğut.'
                  : 'Önce taşı ısıt.'
                : 'Bu taşı zıplayarak geç.')
          );
        state.x++;
        return { motion: 'walk', message: 'Bir adım ilerledi' };
    }
  }

  function createExecContext(ast) {
    return {
      ast: Array.isArray(ast) ? ast : [],
      stack: [{ nodes: Array.isArray(ast) ? ast : [], index: 0, ifChainMatched: false }],
      steps: 0,
      finished: false,
      result: null,
    };
  }

  function advanceFrameStack(ctx) {
    while (ctx.stack.length > 0) {
      const top = ctx.stack[ctx.stack.length - 1];
      if (top.index < top.nodes.length) {
        return top;
      }
      if (top.repeatRemaining && top.repeatRemaining > 1) {
        top.repeatRemaining -= 1;
        top.index = 0;
        top.ifChainMatched = false;
        return top;
      }
      ctx.stack.pop();
    }
    return null;
  }

  function finish(ctx, event, error) {
    ctx.finished = true;
    ctx.result = { ...event, done: true, won: !error, message: error || 'Geçide ulaştın!', steps: ctx.steps };
    return ctx.result;
  }

  function stepProgram(ast) {
    if (!context) {
      context = createExecContext(ast);
      const issue = validate(ast);
      if (issue) return finish(context, issue, issue.message);
      context.used = new Set();
    }
    const ctx = context;
    if (ctx.finished) return ctx.result;
    while (true) {
      const frame = advanceFrameStack(ctx);
      if (!frame)
        return finish(
          ctx,
          {},
          'Program bitti. Geçide ' + (level.path.length - 1 - state.x) + ' taş daha var.'
        );
      const n = frame.nodes[frame.index++];
      const { type, id, condition: c } = n;
      if (ctx.steps >= level.maxSteps)
        return finish(ctx, { id }, 'Çok fazla işlem var. Tekrar sayısını azaltmayı dene.');
      if ((type === 'else_if' || type === 'else') && frame.ifChainMatched) continue;
      const event = { id, type, steps: ++ctx.steps };
      if (type === 'repeat') {
        ctx.stack.push({
          nodes: n.body,
          index: 0,
          ifChainMatched: false,
          repeatRemaining: n.count,
          loop: true,
        });
        return { ...event, message: n.count + ' kez tekrarla' };
      }
      if (['if', 'else_if', 'else'].includes(type)) {
        const passed = type === 'else' || evaluateCondition(c);
        frame.ifChainMatched = passed;
        if (type === 'if') frame.operands = [];
        if (c && typeof c === 'object') frame.operands.push(c.left, c.right);
        if (passed) {
          ctx.stack.push({
            nodes: n.body,
            index: 0,
            ifChainMatched: false,
            branch: type,
            operands: frame.operands.slice(),
            loop: frame.loop,
          });
        }
        let message = 'else çalışıyor';
        if (c) {
          const expr =
            typeof c === 'object' ? operand(c.left) + ' ' + c.op + ' ' + operand(c.right) : format(c);
          message = expr + ' → ' + (passed ? 'Doğru' : 'Yanlış');
        }
        return { ...event, passed, message };
      }
      if (frame.branch) ctx.used.add(frame.branch);
      if (frame.loop) ctx.used.add('repeat');
      const action = executeAction(type, frame);
      Object.assign(event, action);
      if (action.error) return finish(ctx, event, action.error);
      if (state.items[state.x] === 'G') {
        if (state.items.includes('C'))
          return finish(ctx, event, 'Bir kristali geride bıraktın. Üzerindeyken topla.');
        const unused = level.needs.find((t) => !ctx.used.has(t));
        if (unused)
          return finish(
            ctx,
            event,
            labels[unused] + ' içindeki eylem hiç çalışmadı. Kararlarını kontrol et.'
          );
        return finish(ctx, event);
      }
      return event;
    }
  }
  R.GameEngine = {
    initial,
    loadLevel,
    getState: () => copy(state),
    stepProgram,
    validate,
    evaluateCondition,
    formatConditionLabel: format,
  };
})(window.Robox);
