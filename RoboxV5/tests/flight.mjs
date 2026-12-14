import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {login} from './student.mjs';
import {checkpoint} from '../src/field/checkpoints.js';
import {fresh} from '../src/core/engine.js';
const browser=await chromium.launch({...(process.platform==='win32'?{channel:'chrome'}:{}),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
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
 await p.reload();await login(p);await p.tap('#field .primary');await p.waitForFunction(key=>{
   const s=JSON.parse(localStorage.getItem(key));
   return s?.phase==='end'&&s.time>.75&&!s.grace;
 },key,{timeout:30000});
 const until=async test=>p.waitForFunction(test,key,{timeout:45000});
 const touch=await p.context().newCDPSession(p);
 const input=(type,x,y)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
 const press=async name=>{
   const b=await p.locator('[data-act='+name+']').boundingBox();
   assert.ok(b&&b.x>0&&b.y>0&&b.x+b.width<844&&b.y+b.height<390);
   await input('touchStart',b.x+b.width/2,b.y+b.height/2);
 };
 const lift=()=>input('touchEnd');
 await press('attack');await until(k=>JSON.parse(localStorage.getItem(k)).charge>=2.2);
 await shot('charge-touch');await lift();
 await p.tap('[data-act=jet]');
 await p.waitForSelector('[data-act=descend]:visible');
 await press('jump');await until(k=>JSON.parse(localStorage.getItem(k)).height>12);await lift();
 await shot('flight-touch');
 await input('touchStart',395,212);await input('touchMove',460,93);await lift();
 await until(k=>JSON.parse(localStorage.getItem(k)).pitch<-.5);
 await shot('underside-touch');
 await input('touchStart',356,108);await input('touchMove',357,359);await lift();
 await until(k=>JSON.parse(localStorage.getItem(k)).pitch>.65);
 await shot('overhead-touch');
 await press('descend');await until(k=>JSON.parse(localStorage.getItem(k)).height<10);await lift();
 await p.tap('[data-act=war]');await p.waitForSelector('.burning');
 await p.tap('[data-act=quake]');await until(k=>JSON.parse(localStorage.getItem(k)).ultimate?.fired);
 await shot('pressure-touch');
 assert.deepEqual(errors,[]);
 console.log('PASS touch charging, ascent, underside and overhead orbit, descent and shockwave');
}finally{await browser.close()}
