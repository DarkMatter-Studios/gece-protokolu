import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {login} from './student.mjs';
const browser=await chromium.launch({...(process.platform==='win32'?{channel:'chrome'}:{}),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const out=process.env.ROBOX_SCREEN_DIR;
const url=new URL('../dist/RoboxV3.html',import.meta.url).href;
const errors=[];
try{
 for(const mobile of [true,false]){
  const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1240,height:760},hasTouch:mobile,isMobile:mobile});
  p.setDefaultTimeout(15000);
  const shot=async n=>{if(out)await p.screenshot({path:out+'/'+n+(mobile?'-mobile':'')+'.png'});};
  p.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});
  const act=async sel=>{if(mobile)await p.tap(sel);else await p.click(sel)};
  const scene=async id=>{
    if(!await p.locator('#test-picker').isVisible())await act('#test-switch');
    await act('[data-scene="'+id+'"]');
    await p.waitForSelector('body:not(.is-xfading)');
    await p.waitForTimeout(650);
  };
  await p.goto(url);
  await p.waitForSelector('#btn-login:enabled');
  await p.waitForTimeout(1100);await shot('login');
  await act('#btn-login');assert.ok(await p.locator('#student-error').innerText());
  await p.fill('#student-name','Test');await p.fill('#student-number','1x');await act('#btn-login');
  assert.ok(await p.locator('#student-error').innerText());
  if(mobile)await p.setViewportSize({width:844,height:390});
  if(mobile)await act('#test-launch');else await p.keyboard.press('F8');
  await shot('picker');
  await scene('high');await p.waitForSelector('.program-panel');await shot('blocks');
  const drag=async(src,dst,frac=.55)=>{
    const a=await p.locator(src).boundingBox(),b=await p.locator(dst).boundingBox();
    const x=a.x+a.width*.45,y=a.y+a.height*.5,tx=b.x+b.width*.5,ty=b.y+b.height*frac;
    if(mobile){
      const c=await p.context().newCDPSession(p);
      const send=(type,x,y)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x,y}]});
      await send('touchStart',x,y);await send('touchMove',(x+tx)/2,y);await send('touchMove',tx,ty);await send('touchEnd');await c.detach();
    }else{await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(tx,ty,{steps:6});await p.mouse.up();}
  };
  await drag('[data-key=add]','.program-chain');
  assert.equal(await p.locator('.chosen').count(),1);
  await act('[data-key=hot]');
  await drag('#field [data-index="1"]','#field [data-index="0"]',.1);
  assert.equal(await p.locator('#field [data-index="0"]').getAttribute('data-command'),'hot');
  await act('[data-key=cool]');await shot('ready-test');await act('#field .primary:not([hidden])');await p.waitForSelector('.passed').catch(async e=>{console.log(await p.locator('.program-panel').innerText());throw e});
  await scene('arc');
  await act('[data-key=dash]');
  for(let i=0;i<3;i++){
    await act('#field .primary:not([hidden])');
    await p.waitForSelector('#field .primary:enabled:not([hidden])');
  }
  await p.waitForSelector('.skip-test');await shot('skip');
  await act('.skip-test');await p.waitForSelector('.passed');
  await act('#field .primary:not([hidden])');
  await p.waitForSelector('[data-act="arc"]',{state:'attached'});
  await p.waitForTimeout(800);
  if(!mobile){
    console.log('Pointer lock',await p.evaluate(()=>!!document.pointerLockElement));
    await p.keyboard.press('Escape');await p.waitForSelector('.f-card');
    assert.equal(await p.evaluate(()=>!!document.pointerLockElement),false);
  }
  await scene('0');
  await p.waitForSelector('#log-close');await act('#log-close');
  await p.getByText('turn(-90°)',{exact:true}).waitFor();
  await shot('code');
  assert.equal(await p.evaluate(()=>localStorage.getItem('robox.v3.state')),null);
  assert.equal(await p.evaluate(()=>localStorage.getItem('robox.v3.expedition.1')),null);
  await p.close();console.log('PASS drag, hints, checkpoints, isolation',mobile);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
