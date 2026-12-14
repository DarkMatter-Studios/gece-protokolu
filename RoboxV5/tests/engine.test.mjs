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

function advance(seq, world, history, limit=Infinity) {
  validate(seq);
  const applied=[];
  for(const e of execute(seq,world,history)){
    if(e.action) { act(world,e.action,e.n.arg); applied.push(e.action); }
    history.set(e.key,e.value);
    if(applied.length===limit) break;
  }
  return applied;
}
const route=[{id:'a',k:'for',arg:3,body:[{id:'b',k:'go'}]}];
let progress=new Map(), robot=fresh(0);
advance(route, robot, progress, 1);
assert.equal(robot.x,2);
assert.deepEqual(advance(route,robot,progress),['go','go']);
assert.equal(robot.x,4);
route.push({k:'collect',id:'c'});
assert.deepEqual(advance(route,robot,progress),['collect']);
assert.ok(robot.done);
progress.clear();
robot=fresh(0);
assert.equal(advance(route,robot,progress).length,4);
robot=fresh(1); progress.clear();
const toRelay=['go','go','power','go'].map((k,id)=>({k,id}));
advance(toRelay, robot, progress);
assert.throws(()=>advance([...toRelay,{k:'go',id:4}],robot,progress));
assert.deepEqual(advance([...toRelay,{k:'open',id:5}],robot,progress),['open']);
assert.ok(robot.power && robot.open && robot.x===4);
const offset=[{id:'n',k:'x',arg:1}];
robot=fresh(0); progress.clear();
advance(offset,robot,progress);
offset[0].arg=-1;
advance(offset,robot,progress);
assert.equal(robot.x,1);
console.log('PASS continue after stop, edits, loops, gate error and reset');


import {reaktor,sarj,uygula} from '../src/core/reactor.js';
import {restoreWorld} from '../src/core/engine.js';
const low=fresh(0);
assert.equal(low.charge,1);
assert.throws(()=>uygula(low,'collect'));
assert.equal(low.charge,1);
for(let j=0;j<3;j++) assert.equal(uygula(low,'go'),0);
const before={...low};
assert.ok(uygula(low,'go')>0);
const delay=uygula(low,'collect');
assert.ok(delay>7);
assert.deepEqual(low,before);
assert.deepEqual(restoreWorld(0,low),before);
sarj(low,delay+.01);
assert.equal(uygula(low,'collect'),0);
assert.equal(reaktor(low).kapasite,2);
assert.equal(reaktor(low).sinir,3);
sarj(low,100);
assert.equal(low.charge,2);
assert.equal(restoreWorld(0,low).charge,2);
console.log('PASS charge, wait, module, capacity and persistence');

