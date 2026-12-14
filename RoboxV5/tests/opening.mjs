import {login} from './student.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const b=await chromium.launch({...(process.platform==='win32'?{channel:'chrome'}:{}),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const p=await b.newPage({viewport:{width:1024,height:640}});
 const errors=[];
 p.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,500))});
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(new URL('../index.html',import.meta.url).href);
 await p.evaluate(()=>{
   window.captions=[];
   new MutationObserver(()=>{
     const el=document.querySelector('#cue'),line=document.querySelector('#line');
     if(el&&line&&window.captions.at(-1)!==el.textContent+' '+line.textContent)
       window.captions.push(el.textContent+' '+line.textContent);
   }).observe(document,{subtree:true,childList:true});
 });
 const frame=async n=>{if(process.env.ROBOX_SCREEN_DIR) await p.screenshot({path:process.env.ROBOX_SCREEN_DIR+'/'+n+'.png'})};
 await p.waitForSelector('#parts button');
 await frame('menu');
 await login(p);
 for(const [n,s] of ['HURDA','ELEKTRİK','TAMPON ENERJİ / 1 EB','İÇ SES'].entries()){
   await p.waitForFunction(term=>window.captions.some(t=>t.includes(term)),s);
   if(n===1) await p.waitForTimeout(1770);
   if(n===2) await p.waitForFunction(()=>window.captions.some(t=>t.endsWith('İlk Atış')));
   await frame('intro'+n);
 }
 await p.waitForSelector('#btn-run');
 assert.ok(await p.evaluate(()=>window.captions.some(t=>t.includes('NÜKLEER'))));
 await frame('map');
 assert.deepEqual(errors,[]);
 await p.click('#btn-home');
 const save=await p.evaluate(()=>localStorage.getItem('robox.v3.state'));
 await p.click('#replay');
 await p.click('#skip-intro');
 await p.waitForSelector('#btn-boot-continue');
 assert.equal(await p.evaluate(()=>localStorage.getItem('robox.v3.state')),save);
 assert.deepEqual(errors,[]);
 console.log('PASS intro + controls + replay');
}finally{await b.close()}
