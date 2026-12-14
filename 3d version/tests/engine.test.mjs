import assert from 'node:assert/strict';
import { fresh, act, sense, execute, validate } from '../src/core/engine.js';

const node = (k, arg, body) => ({ k, arg, body });

function run(seq, w) {
  validate(seq);
  const trace = [];
  for (const ev of execute(seq, w)) {
    if (ev.action) {
      trace.push(ev.action);
      act(w, ev.action, ev.n.arg);
    }
  }
  return trace;
}

for (const seq of [
  [node('if', null, [node('go')])],
  [node('for', 0, [node('go')])],
  [node('if', 'ahead', [])],
  [node('x')],
  [node('y', 2)],
  [node('else', null, [node('go')])],
  [node('go'), node('else if', 'wall', [node('go')])]
]) {
  assert.throws(() => validate(seq));
}

let w = fresh(0);
const branch = [
  node('if', 'part', [node('collect')]),
  node('else if', 'ahead', [node('go')]),
  node('else', null, [node('left')])
];
assert.deepEqual(run([node('for', 2, [node('for', 2, branch)])], w), ['go', 'go', 'go', 'collect']);
assert(w.done);

w = fresh(0);
w.d = 3;
assert.deepEqual(run(branch, w), ['left']);
assert.throws(() => act(w, 'go'));
assert.equal(w.x, 1);
assert.equal(w.y, 2);

w = fresh(1);
assert.throws(() => act(w, 'open'));
assert.throws(() => act(w, 'power'));
act(w, 'go');
act(w, 'go');
act(w, 'power');
act(w, 'go');
assert(!sense(w, 'ahead'));
act(w, 'open');
assert(sense(w, 'ahead'));

w = fresh(2);
act(w, 'go');
act(w, 'push');
act(w, 'pull');
assert.deepEqual(w.box, [3, 1]);

w = fresh(0);
assert.throws(() => act(w, 'push'));

w = fresh(0);
w.d = 3;
assert.equal(sense(w, 'ahead'), false);
assert.equal(sense(w, 'eastFree'), true);
run([node('if', 'eastFree', [node('for', 2, [node('x', 1)])])], w);
assert.deepEqual([w.x, w.y, w.d], [3, 2, 0]);
run([node('if', 'northFree', [node('y', -1)]), node('else if', 'southFree', [node('y', 1)])], w);
assert.deepEqual([w.x, w.y, w.d], [3, 3, 1]);
act(w, 'y', -1);
assert.equal(w.d, 3);
act(w, 'x', -1);
assert.deepEqual([w.x, w.y, w.d], [2, 2, 2]);
assert.throws(() => act(w, 'y', 1), /Yol kapalı/);
assert.deepEqual([w.x, w.y, w.d], [2, 2, 2]);

console.log('PASS roboxv3 engine: coordinates, nested loops, all three branches, validation, gates, walls, arm interactions');
