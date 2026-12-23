const assert = require('node:assert/strict');
global.window = global;
require('../js/levels.js');
require('../js/engine.js');
const { LEVELS, GameEngine: E } = Robox;
const action = (type) => ({ type });
const move = action('move_forward'),
  jump = action('jump_over'),
  get = action('collect'),
  door = action('open_door');
const test = (condition, ...body) => ({ type: 'if', condition, body });
const elif = (condition, ...body) => ({ type: 'else_if', condition, body });
const fallback = (...body) => ({ type: 'else', body });
const times = (count, ...body) => ({ type: 'repeat', count, body });
const compare = (left, op, right) => ({ left, op, right });
const heat = (op, v) => compare('Isı', op, v);
const bag = (v) => compare('Çanta', '>', v);
const regulate = (n) =>
  times(n, test(heat('>', '7'), action('cool')), elif(heat('<', '3'), action('warm')), fallback(move));
const solutions = [
  [move, move, get, move, jump],
  [move, test('front_hazard', jump), move],
  [move, get, move, test('has_key', door), move, move],
  [times(4, test('front_hazard', jump), fallback(move))],
  [times(5, test('on_crystal', get), elif('front_hazard', jump), fallback(move))],
  [times(5, test(heat('>', '5'), jump), fallback(move))],
  [times(5, test(heat('<', '3'), jump), fallback(move))],
  [move, get, move, move, get, move, test(bag('1'), door), move, move],
  [regulate(7)],
  [move, get, regulate(6), test(bag('0'), door), move, move],
];
module.exports = { solutions };
function play(i, ast) {
  E.loadLevel(LEVELS[i]);
  const trace = [];
  do {
    trace.push(E.stepProgram(ast));
  } while (!trace.at(-1).done && trace.length < 100);
  return trace;
}
if (require.main === module) {
  solutions.forEach((s, i) => {
    const trace = play(i, s),
      end = trace.at(-1);
    assert.equal(end.won, true, 'Bölüm ' + (i + 1) + ' ' + JSON.stringify(trace));
    assert.equal(E.getState().x, LEVELS[i].path.length - 1);
    console.log(i + 1, LEVELS[i].title, trace.length);
    assert.equal(play(i, []).at(-1).won, false);
  });
  assert.deepEqual(
    play(4, solutions[4])
      .filter((e) => e.passed)
      .map((e) => e.type),
    ['else', 'if', 'else', 'else_if', 'else']
  );
  assert.equal(play(0, [move, move, move, jump]).at(-1).won, false);
  assert.equal(play(2, [move, move, test('has_key', door), move]).at(-1).won, false);
  assert.equal(play(6, [times(5, test(heat('>', '3'), jump), fallback(move))]).at(-1).won, false);
  assert.match(play(6, [times(5, test(heat('', '3'), jump), fallback(move))]).at(-1).message, /yuva/);
  assert.match(play(3, [fallback(move)]).at(-1).message, /hemen/);
  assert.equal(play(6, [times(5, test(compare('3', '>', 'Isı'), jump), fallback(move))]).at(-1).won, true);
  assert.equal(E.evaluateCondition(compare('10', '>', '5')), true);
  assert.equal(E.evaluateCondition(compare('5', '<', '5')), false);
  assert.equal(E.evaluateCondition(compare('5', '==', '5')), true);
  assert.equal(E.evaluateCondition(compare('10', '<', '5')), false);
  console.log('All engine checks passed');
}
