import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({...(process.platform==='win32'?{channel:'chrome'}:{}),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const errors=[];
 for(const id of (process.argv.slice(2).length?process.argv.slice(2):['glass','kiln'])){
   const mobile=['glass','ice'].includes(id);
   const p=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1100,height:645},isMobile:mobile,hasTouch:mobile});
   p.setDefaultTimeout(48000);
   p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
   p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,400))}});
   await p.goto(new URL('../dist/RoboxV3.html',import.meta.url).href);
   const act=sel=>mobile?p.tap(sel):p.click(sel);
   const shot=async n=>{if(process.env.ROBOX_SCREEN_DIR)await p.screenshot({path:process.env.ROBOX_SCREEN_DIR+'/'+id+'-'+n+'.png'});};
   await act('#test-launch');await act('[data-scene='+id+']');await act('#field .primary');
   await p.waitForSelector('.hostile');assert.match(await p.innerText('#f-eb'),/50 EB/);
   await shot('entry');
   await p.waitForFunction(()=>document.querySelector('.field-sub').textContent.includes('ÖZEL'));
   await shot('attack');
   if(mobile)await act('.field-task');else await p.keyboard.press('m');
   await p.waitForSelector('.atlas');
   await shot('map');assert.equal(await p.locator('[data-place]').count(),10);
   await act('[data-place=crown]');
   if(mobile)await act('.f-war');else await p.keyboard.press('v');
   await p.waitForSelector('.burning');assert.match(await p.innerText('#f-heat'),/Isı 0/);
   assert.match(await p.innerText('#f-eb'),/∞/);
   if(mobile)await act('[data-act=quake]');else await p.keyboard.press('x');
   await p.waitForFunction(()=>document.querySelector('.field-sub').textContent.includes('temizlendi'));
   await shot('cleared');
   await p.close();console.log('PASS biome, special warning, waypoint, war reserves and camp clear',id);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
