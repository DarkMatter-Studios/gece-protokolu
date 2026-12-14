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
 const down=key=>p.keyboard.down(key),up=key=>p.keyboard.up(key),tap=key=>p.keyboard.press(key);
 await down('f');
 await p.waitForFunction(()=>document.querySelector('.f-charge b').textContent==='Halka');
 await shot('plasma-charge');await up('f');
 await until(k=>JSON.parse(localStorage.getItem(k)).level===3);
 await tap('v');await p.waitForSelector('.burning');
 await tap('c');await until(k=>JSON.parse(localStorage.getItem(k)).ultimate?.fired);await shot('plasma-sky');
 await until(k=>!JSON.parse(localStorage.getItem(k)).ultimate);
 await down('f');await p.waitForSelector('.f-charge:not([hidden])');
 await until(k=>JSON.parse(localStorage.getItem(k)).charge>=.78);
 await shot('plasma-red');await up('f');
 await until(k=>JSON.parse(localStorage.getItem(k)).ultimate?.fired);await shot('plasma-sweep');
 await until(k=>!JSON.parse(localStorage.getItem(k)).ultimate);
 await tap('g');await p.waitForFunction(()=>document.querySelector('[data-act=jet]').textContent==='İn');
 await down('Space');await until(k=>JSON.parse(localStorage.getItem(k)).height>10);await up('Space');
 await shot('plasma-flight');
 const h=(await state()).height;
 await down('z');await until(k=>JSON.parse(localStorage.getItem(k)).height<9);await up('z');
 assert.ok((await state()).height<h);
 await tap('x');await until(k=>JSON.parse(localStorage.getItem(k)).ultimate?.fired);await shot('plasma-quake');
 assert.ok((await state()).jet);
 assert.deepEqual(errors,[]);
 console.log('PASS all three attacks, charge, war charge, climbing, descending and airborne casting');
}finally{await browser.close()}
