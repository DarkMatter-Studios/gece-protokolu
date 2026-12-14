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
   await act('#test-launch');await act('[data-scene=frontier]');await act('#field .primary');
   await p.waitForSelector('[data-act=attack]',{state:'attached'});await p.waitForTimeout(900);

   const point=async name=>{
     const b=await p.locator('[data-act='+name+']').boundingBox();
     return {x:b.x+b.width/2,y:b.y+b.height/2};
   };
   const key=async (name,code)=>{
     if(!mobile)return p.keyboard.press(code);
     const {x,y}=await point(name);
     await p.touchscreen.tap(x,y);
   };
   const session=await p.context().newCDPSession(p);
   const fist=async down=>{
     if(!mobile)return down?p.mouse.down({button:'right'}):p.mouse.up({button:'right'});
     const touchPoints=down?[await point('fist')]:[];
     await session.send('Input.dispatchTouchEvent',{type:down?'touchStart':'touchEnd',touchPoints});
   };
   await p.clock.pauseAt(Date.now()+5000);
   const advance=async ms=>{for(;ms>0;ms-=115)await p.clock.fastForward(Math.min(ms,115));};
   const label=()=>p.locator('.f-combo strong').textContent();
   if(mobile)await key('attack');else await p.mouse.click(360,240);
   await advance(215);assert.match(await label(),/Yatay/);
   await fist(true);await fist(false);await advance(250);
   assert.match(await label(),/Kroşe/);
   await shot('hook');
   await advance(210);
   await key('dodge','Shift');await advance(65);
   await shot('dash');
   await fist(true);await fist(false);await advance(227);
   assert.match(await label(),/Atılma · Aparkat/);
   await advance(380);
   for(const big of [false,true]){
     if(big){
       if(mobile){const b=await p.locator('.f-war').boundingBox();await p.touchscreen.tap(b.x+10,b.y+10);}
       else await p.keyboard.press('v');
       await advance(130);
       assert.ok(await p.locator('.burning').isVisible());
     }
     await fist(true);await advance(800);
     assert.match(await p.locator('.f-charge b').textContent(),/Bırak/);
     if(!big)await shot('coil');
     await fist(false);await advance(big?405:325);
     assert.match(await label(),big?/Tanrı yumruğu/:/Basınçlı/);
     await shot(big?'nova':'piston');
     await advance(740);
     if(big)await shot('tunnel');
   }
   await p.close();console.log('PASS sword, hook, dash uppercut and both charged punches',mobile);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
