import {altitude} from './threats.js';
import {style,styles,comboWindow,nextStyle,fistThreshold} from './combos.js';
import {rank,isWar,fieldKit,MAX_EB} from './upgrades.js';
// One physical gesture per hold, independent of rendering rate or key repeat.
export class RunControl {
 constructor(){this.held=new Set();}
 press(id,time){
   if(!this.held.size)this.start=time;
   this.held.add(id);
 }
 running(time){return this.held.size>0&&time-this.start>=180;}
 release(id,time,cancel=false){
   return this.held.delete(id)&&!this.held.size&&!cancel&&time-this.start<180;
 }
 reset(){this.held.clear();}
}
export const dashDuration=s=>s.boost?.27:.198;
export const heading=s=>s.cam+Math.PI;
export const moves=()=>({
 combo:0,chain:0,buffer:0,pending:null,fistCharge:0,dashLink:0,lunge:false,hits:0,hitWindow:0,ringSwing:false,freeze:0,finishing:0,mode:'cut',
 height:0,vy:0,charge:0,waveCD:0,bolas:[],arcHits:[],boost:false
});
export const duration=s=>style(s)?.time??(s.mode==='heavy'?.48:.34);
export const progress=s=>s.slash>0?1-s.slash/duration(s):0;
export const cost=mode=>stylesCost(mode)??({flip:1.2,heavy:3,cast:2,cut:.65,cross:.65,rise:.85,spin:1,cleave:1.15,cyclone:1.05,dive:1.15})[mode];

function stylesCost(mode){
 if(mode==='piston')return 2;
 if(mode==='nova')return 0;
 if(styles[mode]?.fist)return .9;
}

function strike(s,f,power,send,melee){
 if(f.hp<=0)return;
 const breaker=melee&&style(s)?.finisher;
 const armored=f.type==='titan'&&f.prep>0&&!breaker;
 const raw=power+rank(s,'blade');
 f.hp-=armored?Math.ceil(raw*.55):raw;
 f.flash=.26;f.recoil=0;
 if(!armored){
   f.prep=0;f.rush=f.strafe=0;f.cd=breaker?1.15:.62;
   if(breaker){f.stun=.65;f.cast=null;}
 }
 if(melee)s.freeze=power>=2?.052:.029;
 send(f.hp<=0?'break':'strike',f);
}

export function motion(s,dt,input,move,send,angle,speed){
 const {dodge,arc,jump}=input;
 s.dashLink=Math.max(0,s.dashLink-dt);
 s.waveCD=Math.max(0,s.waveCD-dt);
 if(s.jet){
   const outside=s.z< -43;
   const lift=input.lift||0;
   if(lift)s.liftoff=false;
   const cruise=outside?4.75:2.55;
   const desired=lift*(input.run?18:10);
   if(s.liftoff){
     s.height+=(cruise-s.height)*(1-Math.exp(-dt*5));
     if(Math.abs(cruise-s.height)<.04)s.liftoff=false;
   }else{
     s.vy+=(desired-s.vy)*(1-Math.exp(-dt*(lift?9:14)));
     s.height=Math.max(.32,s.height+s.vy*dt);
     if(s.height<=.32)s.vy=Math.max(0,s.vy);
   }
   if(!outside&&s.height>3.1){
     s.height=Math.max(3.1,s.height-14*dt);s.vy=Math.min(0,s.vy);
   }
 }else if(jump&&s.height<=0&&!s.dash){
   s.vy=8.5;send('jump');
   if(s.slash&&progress(s)>(style(s)?.at??.51)+.02)s.slash=0;
 }
 if(!s.jet&&(s.height||s.vy)){
   s.vy-=23*dt;s.height=Math.max(0,s.height+s.vy*dt);
   if(s.height===0){s.vy=0;send('land');}
 }
 if((arc||dodge)&&s.cd===0&&!(s.slash&&s.mode==='flip')){
   const boost=!!(arc&&s.programs.arc),energy=boost?3:1;
   if(isWar(s)||s.eb>=energy){
     if(!isWar(s))s.eb-=energy;
     s.boost=boost;s.dash=dashDuration(s);s.cd=isWar(s)?0:boost?.94:.45;
     s.dashDistance=fieldKit(s)?(boost?17:11):(boost?8.5:6);
     s.dashAngle=s.yaw=heading(s);
     s.slash=0;s.arcHits=[];s.charge=0;s.lunge=false;
     s.dashLink=s.dash+.28;
     if(s.buffer>0)s.buffer=s.dash+.14;
     if(s.chain>0)s.chain=Math.max(s.chain,s.dash+.38);
     if(boost&&!isWar(s))s.heat+=2.5;
     send('dash');
   }else send('low');
 }
 if(s.dash>0){
   // Integrate the easing curve, then sweep in short collision-safe steps.
   const duration=dashDuration(s),q=s.dash/duration,end=Math.max(0,s.dash-dt)/duration;
   const d=(s.dashDistance||6)*(q-end)*(.46+.54*(q+end));
   const n=Math.max(1,Math.ceil(d/.25));
   for(let j=0;j<n;j++){
     move(s,Math.sin(s.dashAngle)*d/n,Math.cos(s.dashAngle)*d/n);
     if(s.boost)for(const f of s.foes){
     if(!s.arcHits.includes(f.id)&&Math.hypot(f.x-s.x,f.z-s.z)<1.42){
       s.arcHits.push(f.id);strike(s,f,s.programs.high?4:2,send,false);
     }
     }
   }
 }else if(speed>.08){
   if(!s.slash)s.yaw=angle;
   const pace=s.z< -42?9.6:s.active?5.52:4.1;
   const sprint=s.jet?(input.run?23:15):pace*(input.run?1.55:1);
   const stride=dt*speed*(s.slash&&s.mode!=='flip'?2.64:sprint);
   move(s,Math.sin(angle)*stride,Math.cos(angle)*stride);
 }
}

export function attackStep(s,dt,input,priorSlash,obstructed,send){
 const {attack,hold,cast}=input;
 const war=isWar(s);
 if(input.fistHold){
   const prev=s.fistCharge||0;
   s.fistCharge=Math.min(fistThreshold,prev+dt);
   if(!s.slash&&!s.dash)s.yaw=heading(s);
   if(prev<fistThreshold&&s.fistCharge>=fistThreshold)send('charged');
 }else if(s.fistCharge>0){
   s.pending=s.fistCharge>=fistThreshold?'blast':'fist';
   s.buffer=Math.max(s.dash,s.slash)+.14;
   s.fistCharge=0;
 }
 const right=s.buffer>0&&(s.pending==='fist'||s.pending==='blast');
 const blast=right&&s.pending==='blast';
 const ring=war&&!hold&&!right&&(attack||s.buffer>0||s.charge>0&&s.charge<.78);
 if(war&&hold&&!right&&s.charge>.18)s.buffer=0;
 const release=!war&&!hold&&s.charge>=.78;
 const prev=s.charge;
 s.charge=hold&&!s.dash?Math.min(war||!fieldKit(s)?.78:2.25,s.charge+dt):0;
 if(s.charge&&!s.slash)s.yaw=heading(s);
 if([.78,1.46,2.2].some(v=>prev<v&&s.charge>=v))send('charged');
 const launch=release||cast;
 if(launch&&s.waveCD>0)send('recovering');
 const combo=nextStyle(s,right);
 const mode=blast?(war?'nova':'piston'):launch&&s.waveCD<=0?(release?'heavy':'cast'):combo.mode;
 if((launch&&s.waveCD<=0||ring||right||!war&&(attack||s.buffer>0))&&!s.slash&&!s.dash){
   const price=cost(ring?'cut':mode);
   s.buffer=0;
   if(!war&&s.heat>=91)send('hot');
   else if(!war&&s.eb<price)send('low');
   else{
     s.mode=mode;s.ringSwing=ring&&!!style(s);
     s.lunge=s.dashLink>0&&!!style(s)&&!blast;s.dashLink=0;
     s.combo=style(s)?combo.step:0;
     s.slash=duration(s);s.chain=style(s)?s.slash+comboWindow:0;
     if(!war){
       s.eb-=price;s.heat+=blast?6:mode==='heavy'?10:mode==='cast'?7:4;
     }
     if(!s.jet){
       if(mode==='flip'||mode==='airJab')s.vy=Math.max(5.85,s.vy);
       if(mode==='cyclone'||mode==='airHook')s.vy=4.9;
       if(mode==='dive'||mode==='plunge')s.vy=-Math.max(4,s.height/.23);
     }
     if(launch){s.waveCD=war?0:release?1.25:.83;s.level=release?(prev>=2.2?3:prev>=1.46?2:1):0;}
     if(s.ringSwing)s.level=3;
     s.yaw=heading(s);
     send('swing',mode);
   }
 }
 const blade=style(s);
 const contact=duration(s)*(1-(blade?.at??.51));
 if(priorSlash>contact&&s.slash<=contact){
   const heavy=s.mode==='heavy'||s.ringSwing;
   if(heavy||s.mode==='cast'){
     const count=s.level===3?10:s.level===2?3:1;
     for(let i=0;i<count;i++){
       const delta=count===10?i*Math.PI/5:count===3?(i-1)*.34:0;
       s.bolas.push({x:s.x,z:s.z,angle:s.yaw+delta,life:heavy?1.05:.74,heavy,hits:[],height:s.height});
     }
     send('slice');
   }
   if(blade?.blast){
     launchPunch(s,send);
   }else if(blade){
     let hit=false;
     for(const f of s.foes){
       const x=f.x-s.x,z=f.z-s.z,d=Math.hypot(x,z);
       const forward=x*Math.sin(s.yaw)+z*Math.cos(s.yaw);
       if(d>=blade.reach+(s.lunge?1.35:0)||(!blade.round&&forward<=0))continue;
       if(Math.abs(s.height-altitude(f))>3.25)continue;
       hit=true;
       strike(s,f,(s.programs.high?3:1)+blade.bonus+(s.lunge?2:0)+Math.min(2,Math.floor(s.hits/4)),send,true);
     }
     if(hit){
       s.hits++;s.hitWindow=1.5;
       if(blade.finisher){
         s.heat=Math.max(0,s.heat-18);s.eb=Math.min(MAX_EB,s.eb+2);
       }
     }
     send('arcTrail',hit);
   }
 }
 updatePunches(s,send);
 for(const w of s.bolas){
   w.life-=dt;w.height=Math.max(0,(w.height||0)-dt*10);
   const d=dt*(w.heavy?18:15);
   w.x+=Math.sin(w.angle)*d;w.z+=Math.cos(w.angle)*d;
   if(obstructed(w.x,w.z,.12)){w.life=0;continue;}
   for(const f of s.foes){
     if(w.hits.includes(f.id))continue;
     const dx=f.x-w.x,dz=f.z-w.z;
     const along=dx*Math.sin(w.angle)+dz*Math.cos(w.angle);
     const across=dx*Math.cos(w.angle)-dz*Math.sin(w.angle);
     if(Math.abs(along)<.85&&Math.abs(across)<(w.heavy?2.53:1.54)){
       w.hits.push(f.id);strike(s,f,(w.heavy?4:2)+(s.programs.high?2:0),send,false);
     }
   }
 }
 s.bolas=s.bolas.filter(w=>w.life>0);
 s.foes=s.foes.filter(f=>f.hp>0);
}

// The pressure front is swept across its entire travel during each tick.
// The origin and heading remain fixed while the player moves or turns.
function launchPunch(s,send){
 const nova=s.mode==='nova';
 const a={kind:s.mode,x:s.x,z:s.z,yaw:s.yaw,at:s.time,height:s.height,hits:[]};
 s.scars=[...(s.scars||[]),a].slice(-8);
 send(nova?'detonate':'thump',a);
}
export function updatePunches(s,send){
 for(const a of s.scars||[]){
   const big=a.kind==='nova';
   if(!big&&a.kind!=='piston')continue;
   const t=s.time-a.at,speed=big?520:32,reach=big?650:10;
   if(t<0||a.passed)continue;
   const tail=a.front??0;
   a.front=Math.min(reach,t*speed+1.2);
   a.passed=a.front===reach;
   const sn=Math.sin(a.yaw),cs=Math.cos(a.yaw);
   const inside=(o,h)=>{
     const x=o.x-a.x,z=o.z-a.z,d=x*sn+z*cs;
     if(d<0||d>a.front||d<tail-.55)return false;
     return Math.hypot(x*cs-z*sn,h-a.height)<(big?7.5:1.35+.09*d);
   };
   for(const f of s.foes){
     if(f.hp<=0||a.hits.includes(f.id)||!inside(f,altitude(f)))continue;
     if(!a.hits.length){s.hits++;s.hitWindow=1.5;}
     a.hits.push(f.id);
     if(big){f.hp=0;send('break',f);}
     else{
       strike(s,f,s.programs.high?6:3,send,false);
       if(!f.prep){f.aim=a.yaw;f.push=1.12;f.stun=.28;}
     }
   }
   s.bolts=s.bolts.filter(b=>!inside(b,b.alt||0));
 }
}
