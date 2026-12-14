import ImpactWorker from './impact.worker.js?worker&inline';
import {soundBank,cacheCue} from './combat.js';
import {isWar,fieldKit} from '../field/upgrades.js';

const warmed=new WeakSet();
export function primeImpacts(audio){
 const ctx=audio.ctx;
 if(!ctx||!audio.master||warmed.has(ctx))return;
 warmed.add(ctx);
 // Portable build embeds the worker. playCue also works if workers are blocked.
 try{
   const worker=new ImpactWorker();
   worker.onmessage=({data})=>cacheCue(audio,data.name,data.channels);
   worker.onerror=()=>worker.terminate();
 }catch{}
}

// Continuous voices use the Web Audio clock. No per-frame creation of clips.
export class Drive {
 constructor(audio){this.audio=audio;}
 start(){
   const {ctx}=this.audio,output=this.output=ctx.createGain();
   output.gain.value=0;output.connect(soundBank(this.audio).bus);
   this.voices=[];
   for(const ratio of [1,1.008,2,3.01,6]){
     const osc=ctx.createOscillator(),vol=ctx.createGain();
     osc.type=ratio===2?'triangle':'sine';
     vol.gain.value=0;osc.connect(vol).connect(output);osc.start();
     this.voices.push({osc,vol,ratio});
   }
   const src=this.wind=ctx.createBufferSource();
   const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
   const samples=noise.getChannelData(0);
   for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
   src.buffer=noise;src.loop=true;
   const filter=this.filter=ctx.createBiquadFilter();
   filter.type='bandpass';filter.Q.value=.86;
   this.air=ctx.createGain();this.air.gain.value=0;
   src.connect(filter).connect(this.air).connect(output);src.start();
 }
 stop(){
   if(!this.output)return;
   const t=this.audio.ctx.currentTime;
   this.output.gain.setTargetAtTime(0,t,.016);
   for(const {osc} of this.voices)osc.stop(t+.094);
   const out=this.output;
   this.wind.onended=()=>out.disconnect();this.wind.stop(t+.095);
   this.output=null;
 }
 update(s,active,run){
   const {ctx,prefs}=this.audio;
   if(!ctx||!prefs.sfx||!prefs.master||!active||!s.active||(!s.jet&&s.charge<.075&&!(s.fistCharge>.075)))return this.stop();
   if(!this.output)this.start();
   const t=ctx.currentTime,war=isWar(s),q=Math.min(1,Math.max((s.fistCharge||0)/.65,s.charge/(war||!fieldKit(s)?.78:2.2)));
   const jet=s.jet?Math.min(1,.32+Math.abs(s.vy)*.04+(run?.33:0)):0;
   const pulse=.88+.12*Math.sin(s.time*(war?20:13));
   const note=q?(war?44:59)*(1+q*1.45):43+jet*23;
   this.output.gain.setTargetAtTime(prefs.sfx*(s.ultimate?.21:1),t,.032);
   for(const {osc,vol,ratio} of this.voices){
     const bright=ratio>2?.4*q:1;
     osc.frequency.setTargetAtTime(note*ratio,t,.047);
     vol.gain.setTargetAtTime((q*.135+.038+jet*.029)*pulse*bright/Math.sqrt(ratio),t,.034);
   }
   this.filter.frequency.setTargetAtTime(226+q*q*2290+jet*888,t,.061);
   this.air.gain.setTargetAtTime(.22*q+.23*jet,t,.048);
 }
}
