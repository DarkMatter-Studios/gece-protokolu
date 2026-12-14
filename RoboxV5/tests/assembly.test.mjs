import assert from 'node:assert/strict';
import {diagnose} from '../src/core/diagnostics.js';
import {execute,fresh,controls,restoreWorld} from '../src/core/engine.js';
import {uygula,sarj} from '../src/core/reactor.js';
import {programs,fixed} from './assembly.mjs';
assert.deepEqual(controls,['if','else if','else','for']);
for(const [idx,seq] of programs.entries()){
 const report=diagnose(idx,seq);
 if(idx<2)assert.equal(report,null);
 else{
   assert.ok(report.ok,JSON.stringify(report));
   assert.equal(report.checks.length,idx);
 }
 let robot=fresh(idx),history=new Map();
 for(let i=0;i<700&&!robot.done;i++){
   const ev=execute(seq,robot,history).next().value;
   assert.ok(ev);
   if(ev.action){
     const delay=uygula(robot,ev.action,ev.n.arg);
     if(delay){
       sarj(robot,delay+.1);assert.equal(uygula(robot,ev.action,ev.n.arg),0);
     }
   }
   history.set(ev.key,ev.value);
   robot=restoreWorld(idx,JSON.parse(JSON.stringify(robot)));
 }
 assert.ok(robot.done);
}
const old=diagnose(2,fixed);
assert.equal(old.ok,false);assert.equal(old.checks[0].ok,true);assert.equal(old.checks[1].ok,false);
const shortcut=structuredClone(fixed);shortcut.at(-1).k='interact';assert.equal(diagnose(2,shortcut).ok,false);
const partial=structuredClone(programs[3]);partial[0].arg=1;
assert.equal(diagnose(3,partial).ok,false);
console.log('PASS four assembly routes, five alternate checks, branch resume, no linear bypass');
