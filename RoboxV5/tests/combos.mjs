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
   const start=Date.now();
   await p.clock.install({time:start});
   await p.goto(new URL('../dist/RoboxV3.html',import.meta.url).href);
   const act=sel=>mobile?p.tap(sel):p.click(sel);
   const shot=async n=>{if(process.env.ROBOX_SCREEN_DIR)await p.screenshot({path:process.env.ROBOX_SCREEN_DIR+'/'+n+(mobile?'-mobile':'')+'.png'});};
   await act('#test-launch');await act('[data-scene=valley]');await act('#field .primary');
   await p.waitForSelector('[data-act=attack]',{state:'attached'});await p.waitForTimeout(900);
   assert.ok(await p.isDisabled('.f-war'));
   assert.ok(await p.isHidden('.f-powers'));
   await shot('locked');
   if(!mobile){
     await p.keyboard.press('v');await p.keyboard.press('x');
     await p.waitForSelector('.field-sub:not(:empty)');
     assert.ok(await p.isDisabled('.f-war'));
   }
   const btn=await p.locator('[data-act=attack]').boundingBox();
   const attack=()=>mobile?p.touchscreen.tap(btn.x+btn.width/2,btn.y+btn.height/2):p.mouse.click(357,253);
   // Step the browser clock explicitly so rendering speed cannot break the chain.
   await p.clock.pauseAt(Date.now()+5000);
   const advance=async ms=>{for(;ms>0;ms-=100)await p.clock.fastForward(Math.min(ms,100));};
   for(const [i,ms] of [335,310,370,490,348].entries()){
     await attack();
     if(i===3){await advance(230);await shot('spin');await advance(ms-230);}
     else await advance(ms);
     assert.equal(await p.locator('.f-combo span').textContent(),'SERİ  '+(i+1)+' / 5');
   }
   await shot('finisher');
   assert.ok(await p.locator('.f-combo').isVisible());
   assert.ok(await p.evaluate(()=>{
     const a=document.querySelector('.f-combo').getBoundingClientRect();
     return [...document.querySelectorAll('.field-markers span')].every(n=>{
       const b=n.getBoundingClientRect();
       return b.right<a.left||b.top>a.bottom||b.bottom<a.top;
     });
   }));
   await p.close();console.log('PASS kit lock and five swings',mobile);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
