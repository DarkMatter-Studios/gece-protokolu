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
   await act('#test-launch');await act('[data-scene=siege]');await act('#field .primary');
   await p.waitForTimeout(1300);await shot('gate07');
   if(mobile)await act('.f-use');else await p.keyboard.press('e');
   await p.waitForSelector('.program-panel');
   for(const key of ['listen','branch','transmit'])await act('#field [data-key='+key+']');
   await act('#field .primary:not([hidden])');await p.waitForSelector('.passed');await act('#field .primary:not([hidden])');
   await p.waitForSelector('.hostile');await p.waitForTimeout(450);await shot('siege');
   if(mobile)await act('[data-act=quake]');else await p.keyboard.press('c');
   await p.waitForFunction(()=>document.querySelector('.field-task').textContent.includes('2 / 999'));
   await p.waitForTimeout(330);await shot(mobile?'quake':'skycut');
   await p.waitForTimeout(2200);
   if(mobile)await act('[data-act=jet]');else await p.keyboard.press('g');
   await p.waitForFunction(()=>document.querySelector('[data-act=jet]').textContent==='İn');await p.waitForTimeout(770);
   await shot('jet');
   if(mobile){
     await act('#test-switch');
     await p.fill('#wave-number','999');
     await act('#test-wave button');await act('#field .primary');
     await p.waitForSelector('.hostile');await shot('last');
     await act('[data-act=quake]');await p.waitForSelector('.f-card');
     assert.match(await p.innerText('.f-card'),/Son vagon/);
     await shot('finish');
   }
   await p.close();
   console.log('PASS gate, first defense, ultimate, next wave, jet',mobile);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
