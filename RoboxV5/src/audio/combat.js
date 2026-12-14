// Render each cue once. Short transients, inharmonic ringing and early stereo
// reflections share one sample clock, independent of the frame rate.
import {impactLengths,renderImpact} from './impact.js';
const lengths={...impactLengths,draw:.7,release:1.21,grip:.58,equip:1.33,pulse:1.24,burst:2.38,swing:.48,flip:.55,
 dash:.44,strike:.74,break:1.18,hurt:.67,charged:.55,slice:.89,jump:.34,land:.36,static:.31};
export function renderCue(name,rate=32000){
 if(impactLengths[name])return renderImpact(name,rate);
 const n=Math.ceil(lengths[name]*rate),dry=new Float32Array(n);
 let seed=337;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function layer(delay,duration,amp,start,end,attack=.003,fall=5,noise=false){
   const a=Math.floor(delay*rate),len=Math.floor(duration*rate);
   let phase=0,low=0,band=0;
   for(let j=0;j<len&&a+j<n;j++){
     const p=j/len,f=start+(end-start)*p,dt=j/rate;
     const env=Math.min(1,dt/attack)*Math.exp(-p*fall)*Math.min(1,(1-p)*36);
     if(noise){
       // Swept band-pass with a soft skirt.
       const k=Math.min(.92,6.28*f/rate);
       low+=k*band;band+=k*((rand()*2-1)-low-.65*band);
       dry[a+j]+=band*amp*env;
     }else{
       phase+=Math.PI*2*f/rate;
       dry[a+j]+=Math.sin(phase)*amp*env;
     }
   }
 }
 const wash=(t,d,a,f,g,rise=.001,decay=5)=>layer(t,d,a,f,g,rise,decay,true);
 const metal=(t,f,a)=>{
   wash(t,.084,a,4280,840);
   for(const [i,r] of [1,1.71,2.319,3.832,5.16].entries())
     layer(t+i*.001,.56-i*.069,a*.48/(1+i*.48),f*r,f*r*.987,.001);
 };
 const thud=(t,a)=>{
   layer(t,.121,a,142,45,.002,3.87);
   layer(t+.022,.29,a*.56,66,34,.011);
   wash(t,.142,a,860,120);
 };
 const spark=(t,count,span,amp)=>{
   for(let i=0;i<count;i++){
     const offset=t+rand()*span;
     wash(offset,.008+rand()*.044,amp*(.5+rand()),4200*rand()+600,1400,.0003);
     layer(offset,.009,amp*.47,7000*rand()+140,130,.0004);
   }
 };
 switch(name){
 case 'pulse':
   for(const t of [0,.18])thud(t,.5);
   layer(.15,1,.226,123,770,.7,.91);wash(.12,.95,.42,200,5130,.79,1);
   break;
 case 'burst':
   thud(0,.96);metal(.014,491,.52);layer(.033,1.46,.6,81,32,.045,4);
   wash(.02,1.87,.86,2980,80,.028,3);spark(0,72,1.44,.39);
   for(const hz of [220,330,443,658])layer(.11,2.13,.093,hz*.88,hz,.13,2.83);
   break;
 case 'equip':
   for(let i=0;i<5;i++){
     const t=i*.122;
     wash(t,.155,.31,263,2482,.05,2.84);metal(t+.059,311+i*74,.33);thud(t+.06,.27);
   }
   layer(.61,.64,.12,882,878,.007,3.5);spark(.1,23,.74,.18);break;
 case 'release':case 'draw':case 'grip':
   metal(0,name==='draw'?141:241,.49);thud(.025,.4);
   if(name==='release'){wash(.04,.89,.49,344,4860,.32,2.3);spark(.19,33,.67,.235);layer(.19,.87,.18,208,1012,.21,2.48);}
   break;
 case 'swing':case 'flip':case 'dash':
   wash(0,.29,.74,247,1805,.117,2);wash(.045,.27,.52,4204,640,.083,2.77);
   layer(.069,.23,.18,362,71,.059,2.6);layer(.061,.27,.31,121,54,.071,2.8);
   if(name!=='swing'){wash(.11,.32,.52,660,1610,.07,2.3);spark(.058,18,.2,.22);}
   break;
 case 'strike':case 'break':case 'hurt':
   metal(0,name==='hurt'?144:385,.81);thud(.003,.9);
   if(name==='break'){
     wash(.018,.72,.78,1240,83);spark(.05,22,.29,.31);
     for(let i=0;i<7;i++)metal(.1+rand()*.45,215+rand()*544,.19*(1-i/10));
   }
   break;
 case 'static':spark(0,11,.19,.18);break;
 case 'charged':layer(0,.42,.19,552,909);layer(.06,.43,.16,1112,1108);spark(.01,9,.2,.15);break;
 case 'slice':wash(0,.8,.84,4433,80,.036);thud(.009,.84);layer(.02,.6,.21,546,71);spark(.01,24,.42,.24);break;
 case 'jump':wash(.01,.28,.44,291,1780,.032);layer(0,.22,.22,85,255);break;
 case 'land':thud(.001,.4);wash(.042,.24,.34,1390,190);break;
 }
 const stereo=[new Float32Array(n),new Float32Array(n)];
 for(let c=0;c<2;c++){
   const samples=stereo[c],l=Math.round(rate*(c?.043:.056)),r=Math.round(rate*(c?.119:.137));
   for(let i=0;i<n;i++)samples[i]=Math.tanh(dry[i]+(i>l?samples[i-l]*.19:0)+(i>r?samples[i-r]*.13:0))*.8*Math.min(1,(n-i)/480);
 }
 return stereo;
}
const banks=new WeakMap();
export function soundBank(audio){
 const {ctx,master}=audio;
 if(!banks.has(ctx)){
   const bus=ctx.createDynamicsCompressor();
   bus.threshold.value=-9;bus.ratio.value=4;bus.attack.value=.002;bus.release.value=.14;
   const bed=ctx.createGain();
   bed.connect(bus);bus.connect(master);banks.set(ctx,{bus,bed,clips:{},tails:new Set()});
 }
 return banks.get(ctx);
}
export function cacheCue(audio,name,channels,rate=44100){
 const {clips}=soundBank(audio);
 if(clips[name])return;
 const buffer=audio.ctx.createBuffer(2,channels[0].length,rate);
 channels.forEach((a,i)=>buffer.copyToChannel(a,i));clips[name]=buffer;
}
export function playCue(audio,name,pan=0,pitch=1){
 if(!lengths[name])return false;
 const {ctx,master,prefs}=audio;
 if(!ctx||!master||!prefs.sfx||!prefs.master)return true;
 const {bus,bed,clips,tails}=soundBank(audio);
 if(!clips[name]){
   const rate=impactLengths[name]?44100:32000;
   cacheCue(audio,name,renderCue(name,rate),rate);
 }
 const massive=name==='skycut'||name==='horizon'||name==='rupture';
 const now=ctx.currentTime;
 if(massive||name==='gather'){
   // Make room for the next pressure transient even in a long combo.
   bed.gain.cancelScheduledValues(now);
   bed.gain.setTargetAtTime(.28,now,.035);
   bed.gain.setTargetAtTime(1,now+(massive?.62:.6),.28);
   for(const tail of tails)tail.gain.setTargetAtTime(.11*prefs.sfx,now,.078);
 }
 const src=ctx.createBufferSource(),gain=ctx.createGain();
 if(massive)tails.add(gain);
 const target=impactLengths[name]?bus:bed;
 src.buffer=clips[name];src.playbackRate.value=pitch*(impactLengths[name]?1:.98+Math.random()*.04);
 gain.gain.value=prefs.sfx;
 src.connect(gain);
 const panner=ctx.createStereoPanner?.();
 if(panner){panner.pan.value=pan;gain.connect(panner).connect(target);}else gain.connect(target);
 src.onended=()=>{tails.delete(gain);src.disconnect();gain.disconnect();panner?.disconnect();};
 src.start();return true;
}
