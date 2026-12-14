import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {login} from './student.mjs';
import {checkpoint} from '../src/field/checkpoints.js';
import {fresh} from '../src/core/engine.js';
const browser=await chromium.launch({...(process.platform==='win32'?{channel:'chrome'}:{}),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await browser.newPage({viewport:{width:922,height:536}});
 const key='robox.v3.expedition.1',out=process.env.ROBOX_SCREEN_DIR,errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,900));errors.push(m.text())}});
 const shot=async n=>{if(out)await p.screenshot({path:out+'/'+n+'.png'});};
 const state=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
 await p.goto(new URL('../dist/RoboxV3.html',import.meta.url).href);
 await p.evaluate(([s,key,world])=>{
   localStorage.setItem('robox.v3.state',JSON.stringify({levelIndex:3,highest:3,world,program:[]}));
   localStorage.setItem(key,JSON.stringify(s));
 },[{...checkpoint('siege'),z:-268},key,{...fresh(3),done:true,x:7}]);
 await p.reload();await login(p);await p.click('#field .primary');await p.waitForFunction(key=>{
   const s=JSON.parse(localStorage.getItem(key));
   return s?.phase==='end'&&s.time>.75&&!s.grace;
 },key,{timeout:30000});
 const until=async test=>p.waitForFunction(test,key,{timeout:45000});
 await p.keyboard.press('v');await p.waitForSelector('.burning');
 await p.keyboard.press('f');
 await until(key=>JSON.parse(localStorage.getItem(key)).level===3);
 await p.keyboard.down('f');await p.waitForFunction(()=>document.querySelector('.f-charge b').textContent.includes('Bırak'),null,{timeout:30000});
 await p.keyboard.up('f');
 await until(key=>JSON.parse(localStorage.getItem(key)).scars?.some(a=>a.kind==='horizon'));
 await shot('horizon-impact');
 await until(key=>!JSON.parse(localStorage.getItem(key)).ultimate);
 await shot('horizon');
 const initial=await state();
 assert.equal(initial.fuel,100);
 await p.keyboard.down('ShiftLeft');
 await p.waitForSelector('[data-act=dodge].running',{state:'attached'});
 await p.keyboard.down('a');
 await until(key=>JSON.parse(localStorage.getItem(key)).x < -19);
 await p.keyboard.up('a');await p.keyboard.up('ShiftLeft');
 await p.waitForSelector('[data-act=dodge].running',{state:'detached'});
 assert.equal((await state()).z,initial.z);
 await p.keyboard.press('ShiftRight');
 await until(key=>JSON.parse(localStorage.getItem(key)).z < -270);
 assert.deepEqual(errors,[]);
 console.log('PASS war ring, charged horizontal cut, sprint and tap dash');
}finally{await browser.close()}
