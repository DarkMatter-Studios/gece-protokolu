import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({...(process.platform==='win32'?{channel:'chrome'}:{}),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const errors=[];
 for(const mobile of [true,false]){
   const p=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1152,height:688},isMobile:mobile,hasTouch:mobile});
   p.setDefaultTimeout(18000);
   p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
   p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,355))}});
   await p.goto(new URL('../dist/RoboxV3.html',import.meta.url).href);
   const act=sel=>mobile?p.tap(sel):p.click(sel);
   const shot=async n=>{if(process.env.ROBOX_SCREEN_DIR)await p.screenshot({path:process.env.ROBOX_SCREEN_DIR+'/'+n+(mobile?'-mobile':'')+'.png'});};
   await act('#test-launch');await p.fill('#wave-number','20');
   await act('#test-wave button');await act('#field .primary');
   await p.waitForSelector('.hostile');
   const skill=(cmd,key)=>mobile?act('[data-act='+cmd+']'):p.keyboard.press(key);
   await skill('war','v');await p.waitForSelector('.burning');
   await p.waitForTimeout(860);await shot('overload');
   await skill('quake','x');await p.waitForSelector('[data-mod=hull]');await shot('upgrade');
   await act('[data-mod=hull]');await act('[data-mod=war]');
   await p.waitForTimeout(1400);await shot('crater');
   assert.match(await p.innerText('#f-hp'),/∞/);
   assert.match(await p.innerText('#f-eb'),/∞/);
   assert.match(await p.innerText('#f-heat'),/Isı 0/);
   assert.match(await p.innerText('#f-fuel'),/∞/);
   await skill('skycut','c');await p.waitForTimeout(1800);await shot('cleave');
   await p.close();
   console.log('PASS overload, wave 20, both upgrades and free attacks',mobile);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
