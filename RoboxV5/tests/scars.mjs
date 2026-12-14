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
 },[checkpoint('frontier'),key,{...fresh(3),done:true,x:7}]);
 await p.reload();await login(p);await p.click('#field .primary');await p.waitForFunction(key=>{
   const s=JSON.parse(localStorage.getItem(key));
   return s?.phase==='end'&&s.time>.75&&!s.grace;
 },key,{timeout:30000});
 const skip=async n=>p.waitForFunction(([key,n])=>{
   const s=JSON.parse(localStorage.getItem(key));
   return n===13?!s.scars?.length:s.scars?.length&&s.time-s.scars[0].at>=n;
 },[key,n],{timeout:65000});
 await shot('valley-ready');await p.keyboard.press('c');await skip(2);await shot('rift');
 assert.equal((await state()).scars[0].kind,'skycut');
 await p.keyboard.down('a');await p.waitForTimeout(830);await p.keyboard.up('a');
 await skip(8);await shot('rift-side');
 await skip(13);await shot('mended');
 await p.keyboard.press('x');await skip(2);await shot('shatter');
 assert.equal((await state()).scars[0].kind,'quake');
 await skip(10);await shot('shatter-late');
 await skip(13);await shot('restored');
 assert.deepEqual(errors,[]);
 console.log('PASS both deformation timelines and restoration in browser');
}finally{await browser.close()}
