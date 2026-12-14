import {writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({...(process.platform==='win32'?{channel:'chrome'}:{}),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await browser.newPage({viewport:{width:1080,height:645}});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,245))});
 const shot=async n=>{if(process.env.ROBOX_SCREEN_DIR)await p.screenshot({path:process.env.ROBOX_SCREEN_DIR+'/'+n+'.png'});};
 p.setDefaultTimeout(19000);
 if(process.env.ROBOX_SCREEN_DIR)await p.addInitScript(()=>{
   const connect=AudioNode.prototype.connect;
   AudioNode.prototype.connect=function(dst,...args){
     if(dst===this.context.destination&&!window.tapAudio){
       window.tapAudio=this.context.createMediaStreamDestination();
       connect.call(this,window.tapAudio);
     }
     return connect.call(this,dst,...args);
   };
 });
 await p.goto(new URL('../dist/RoboxV3.html',import.meta.url).href);
 await p.click('#test-launch');
 const scene=async id=>{
   await p.click('[data-scene="'+id+'"]');
   await p.waitForSelector('.f-card');
   if(id==='ignite'&&process.env.ROBOX_SCREEN_DIR)await p.evaluate(()=>{
     const stream=document.querySelector('#stage-3d canvas').captureStream(30);
     const audio=window.tapAudio?.stream?.getAudioTracks()[0];if(audio)stream.addTrack(audio);
     window.chunks=[];
     const rec=window.rec=new MediaRecorder(stream,{mimeType:'video/webm',videoBitsPerSecond:3600000});
     rec.ondataavailable=e=>chunks.push(e.data);
     rec.start();
   });
   await p.click('#field .primary:not([hidden])');
 };
 await scene('ignite');
 await p.waitForFunction(()=>document.querySelector('.film-copy strong').textContent.includes('Mitril'));
 await p.waitForTimeout(2020);await shot('armor');
 await p.waitForFunction(()=>document.querySelector('.field-task').textContent.includes('Saldırıyı'));
 if(process.env.ROBOX_SCREEN_DIR){
   const video=await p.evaluate(()=>new Promise(resolve=>{
     rec.onstop=()=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(new Blob(chunks,{type:'video/webm'}))};
     rec.stop();
   }));
   await writeFile(process.env.ROBOX_SCREEN_DIR+'/Mitril.webm',Buffer.from(video,'base64'));
 }
 assert.ok(await p.evaluate(()=>Boolean(document.pointerLockElement)));
 await p.waitForTimeout(1650);await shot('duel');
 await p.mouse.click(520,380);await p.waitForTimeout(220);await shot('attack');
 await p.waitForTimeout(520);await p.keyboard.press('f');
 await p.waitForSelector('.program-panel');
 assert.ok(!await p.evaluate(()=>Boolean(document.pointerLockElement)));
 await p.keyboard.press('F8');await scene('valley');await p.waitForTimeout(1400);await shot('armored');
 await p.keyboard.press('F8');await scene('frontier');await p.waitForTimeout(950);await shot('valley');
 await p.keyboard.down('w');await p.waitForTimeout(1950);await p.keyboard.up('w');await shot('valley-2');
 await p.keyboard.down('f');await p.waitForTimeout(1190);await shot('charged');await p.keyboard.up('f');await p.waitForTimeout(340);await shot('wave');
 await p.keyboard.press('F8');await p.click('[data-scene="0"]');
 await p.waitForSelector('#log-close');
 assert.deepEqual(errors,[]);
 console.log('PASS transformation, PC pointer lock, strike, pause and quick switch');
}finally{await browser.close()}
