import {renderImpact,impactLengths} from '../src/audio/impact.js';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const rate=44100,bank={};
for(const key in impactLengths){
 const [l,r]=bank[key]=renderImpact(key,rate);
 let energy=0,side=0,peak=0;
 for(let i=0;i<l.length;i++){
   peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
   energy+=l[i]*l[i]+r[i]*r[i];
   side+=(l[i]-r[i])**2;
 }
 const rms=Math.sqrt(energy/(2*l.length));
 assert.ok(peak<.81&&rms>.04&&rms<.23&&side>energy*.008,key);
 console.log(key,'peak',peak.toFixed(3),'RMS',rms.toFixed(3));
}
if(process.env.ROBOX_SCREEN_DIR){
 const events=[[0,'gather'],[.58,'skycut'],[6.78,'gather'],[7.36,'rupture'],[14.7,'ascend'],[17.14,'ringShot'],[18.7,'gather'],[19.28,'horizon']];
 const length=Math.round(25.25*rate),out=Buffer.alloc(44+length*4);
 out.write('RIFF');out.writeUInt32LE(out.length-8,4);out.write('WAVEfmt ',8);
 out.writeUInt32LE(16,16);out.writeUInt16LE(1,20);out.writeUInt16LE(2,22);
 out.writeUInt32LE(rate,24);out.writeUInt32LE(rate*4,28);out.writeUInt16LE(4,32);out.writeUInt16LE(16,34);out.write('data',36);
 out.writeUInt32LE(length*4,40);
 for(const [t,key] of events)bank[key].forEach((channel,c)=>{
   for(let i=0;i<channel.length;i++){
     const offset=44+(Math.round(t*rate)+i)*4+2*c;
     out.writeInt16LE(Math.round(channel[i]*32766)+out.readInt16LE(offset),offset);
   }
 });
 writeFileSync(process.env.ROBOX_SCREEN_DIR+'/Robox-SFX.wav',out);
}
