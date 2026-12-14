import {hull,enforceKit,isWar,MAX_EB} from './upgrades.js';
import {altitude,hover,tactics} from './threats.js';
import {sectorById,sectors,bounds,blocked,valleySites,remaining,relays,forestState} from './land.js';
import {classes,specialize,reactor,reactorState,siegeTick,startSiege,shortCount} from './siege.js';
import {motion,attackStep,moves,updatePunches} from './moves.js';
export {progress} from './moves.js';
import {testProgram} from './program.js';
import tr from './tr.json' with { type: 'json' };

export const sites={
 ...valleySites,
 door:{x:0,z:6,name:'Fabrika çıkışı'}, sword:{x:0,z:-4,name:tr.sword_name},
 cool:{x:-11,z:-17,name:'Soğutma istasyonu'}, relay:{x:11,z:-17,name:'Tarama rölesi'},
 safe:{x:-2.12,z:-23,name:'Güvenli bakım'}, grid:{x:2.12,z:-32,name:'İletim hattı'},
 shelter:{x:0,z:-40,name:'Sığınak geçidi'}
};
const patrolTypes={
 wind:['runner','wisp','bastion'],
 array:['lancer','manta','bastion'],
 foundry:['titan','sentinel','reaper']
};
export const cover=[[-4.2,0,2,1.5],[4.2,0,2,1.5],[-5,-10,3,2],[5,-10,3,2],[-5,-21,3,2],[5,-21,3,2]];
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const capacity=s=>s.programs.high?70:s.link?50:s.cool?35:s.active?20:0;
export const locked=s=>['memory','draw','ignite','signal'].includes(s.phase);
export function createField(){
 return {version:1,phase:'memory',age:0,time:0,x:0,z:12,yaw:Math.PI,cam:0,
   eb:MAX_EB,energyCap:MAX_EB,heat:0,hp:100,opened:false,seen:false,active:false,alarm:false,programs:{},
   ...moves(),...reactorState(),warEnd:0,warReady:0,...forestState(),wave:0,foes:[],bolts:[],serial:0,delay:0,grace:0,hit:0,dash:0,cd:0,slash:0,side:0,
   cool:false,relay:false,camp:false,link:false,patrol:0,first:'',skip:false,portrait:false};
}
const phases=['memory','exit','yard','lock','take','draw','power','ignite','battle','arc','signal','valley','end'];
export function valid(s){
 return s?.version===1&&phases.includes(s.phase)&&[s.x,s.z,s.hp,s.eb,s.heat,s.age].every(Number.isFinite)
   &&Array.isArray(s.foes)&&Array.isArray(s.bolts)&&!!s.programs;
}
function phase(s,next){s.phase=next;s.age=0;}
export function resolveMemory(s,skip){
 if(s.phase!=='memory')return;
 s.skip=skip;phase(s,'exit');
}
export function objective(s){
 switch(s.phase){
 case 'exit': return s.opened?'Kapıdan geç.':tr.factory_exit_objective;
 case 'yard': return tr.factory_rear_objective;
 case 'lock': return 'Kabzanın bakım kilidini aç.';
 case 'take': return 'Kılıcı bakım yatağından çıkar.';
 case 'power': return 'İlk çıkış profilini test et.';
 case 'battle':return s.arena?'Antrenman alanı':tr.alarm_first_battle_objective+'  ·  '+(s.wave+1)+' / 3';
 case 'arc':return tr.ability_arc_step_title;
 case 'valley':
   if(!s.cool&&!s.relay)return 'İlk rotanı seç.';
   if(!s.cool)return 'Soğutma hattını onar.';
   if(!s.relay)return 'Tarama rölesini sustur.';
   if(!s.camp)return 'Bakım noktasına dön ve kaydet.';
   if(!s.link)return 'İletim modülünü bağla.';
   if(!s.programs.high)return tr.reactor70_title;
   return tr.aid_shelter_objective;
 case 'end':
   if(s.siege?.complete)return 'Tahliye tamamlandı. Sığınak 07 güvende.';
   if(s.siege){const w=s.siege;return 'Dalga '+w.wave+' / 999   ·   '+(w.waiting?'Başlangıç '+Math.ceil(w.waiting)+' sn':shortCount(w.remaining)+' düşman  /  '+s.foes.length+' küme');}
   if(s.programs.uplink)return 'Sığınak 07’ye dön ve savunmayı başlat.';
   if(s.z> -43)return 'Açılan geçitten dışarı çık.';
   if(s.foes.length)return 'Devriyeyi durdur.  ·  '+s.foes.length+' birim';
   if(!remaining(s).length)return 'Kuzeydeki sığınağa yanıt gönder.';
   return 'Sinyal istasyonlarını bağla.  ·  '+(3-remaining(s).length)+' / 3';
 default:return '';
 }
}
export function targets(s){
 if(s.phase==='exit')return ['door'];
 if(['yard','lock','power','take'].includes(s.phase))return ['sword'];
 if(s.phase==='end'){
   if(s.siege)return [];
   if(s.z> -43)return ['shelter'];
   return remaining(s).length?remaining(s):['vault'];
 }
 if(s.phase!=='valley')return [];
 const list=[];
 if(!s.cool)list.push('cool');
 if(!s.relay)list.push('relay');
 if(list.length)return list;
 return [!s.camp?'safe':!s.programs.high?'grid':'shelter'];
}
export function prompt(s){
 if(s.hp<=0||locked(s))return null;
 if(s.phase==='arc')return ['arc','Ark Adımı'];
 const near=k=>distance(s,sites[k])<2.45;
 if(s.phase==='exit'&&!s.opened&&near('door'))return ['door',tr.factory_open_door];
 if(near('sword')){
   if(s.phase==='yard')return ['try','Kabzayı çek'];
   if(s.phase==='lock')return ['lock','Kilidi programla'];
   if(s.phase==='take')return ['take',tr.sword_extract_action];
   if(s.phase==='power')return ['power','%20 profilini kur'];
 }
 if(s.phase==='valley'||s.phase==='end'){
   if(s.phase==='end'&&!s.foes.length){
     for(const k of remaining(s))if(distance(s,sites[k])<3.35)return [k,'İstasyonu bağla'];
     if(!remaining(s).length&&distance(s,sites.vault)<3.35&&!s.siege)return s.programs.uplink?['defend','Savunmayı başlat']:['uplink','Yayına yanıt ver'];
   }
   if(near('safe'))return ['safe','Bakım ve kayıt'];
   if(near('cool')&&!s.cool)return ['cool','Hattı onar'];
   if(near('relay')&&!s.relay)return ['relay','Röleyi sustur'];
   if(near('grid')&&s.camp&&!s.programs.high)return s.link?['high','Çıkış denetimi']:['grid','İletim modülünü tak'];
   if(near('shelter')&&s.programs.high&&s.phase!=='end')return ['shelter','Geçidi aç'];
 }
 return null;
}
export function applyProgram(s,id,p){
 if(!testProgram(id,p).ok)return false;
 if(s.programs[id]){
   if(distance(s,sites.safe)>2.45)return false;
 }else{
   if(prompt(s)?.[0]!==id)return false;
   if(id==='uplink')startSiege(s);
   if(id==='lock')phase(s,'take');
   if(id==='power')phase(s,'ignite');
   if(id==='arc'){s.wave=1;phase(s,'battle');s.delay=1.6;}
 }
 s.programs[id]=[...p];
 return true;
}
export function interact(s,send){
 const id=prompt(s)?.[0];if(!id)return;
 switch(id){
 case 'defend':startSiege(s);send('defend');break;
 case 'wind':case 'foundry':case 'array':
   s.network[id]=true;s.checkpoint=id;s.hp=hull(s);s.eb=MAX_EB;s.heat=0;
   send('connected',id);break;
 case 'door':s.opened=true;s.doorTime=s.time;send('door');break;
 case 'try':
   s.yaw=Math.atan2(-s.x,-4-s.z);
   phase(s,'lock');send('denied');break;
 case 'take':
   s.yaw=Math.atan2(-s.x,-4-s.z);phase(s,'draw');send('draw');break;
 case 'cool':s.cool=true;s.first||=id;s.heat=0;send('fixed');break;
 case 'relay':s.relay=true;s.first||=id;s.foes=[];s.bolts=[];send('offline');break;
 case 'safe':
   if(s.cool&&s.relay)s.camp=true;
   s.hp=hull(s);s.heat=0;s.eb=MAX_EB;send('safe');break;
 case 'grid':s.link=true;send('grid');break;
 case 'shelter':phase(s,'end');send('end');break;
 default:send('program',id);
 }
}
function obstructed(x,z,r=.4){
 if(z< -43)return blocked(x,z,r);
 return cover.some(([a,b,w,d])=>Math.abs(x-a)<w/2+r&&Math.abs(z-b)<d/2+r);
}
// A split opens a temporary path through cover. Keep the last solid foothold
// so the normal landing rule can move the player clear as the cut seals.
function inSplit(s,x,z){
 return s.scars?.some(a=>{
   if(a.kind==='nova'){
     const age=s.time-a.at;
     const along=(x-a.x)*Math.sin(a.yaw)+(z-a.z)*Math.cos(a.yaw);
     const side=(x-a.x)*Math.cos(a.yaw)-(z-a.z)*Math.sin(a.yaw);
     return age<10&&along>0&&along<age*520&&Math.hypot(side,a.height)<6.8;
   }
   if(a.kind!=='skycut')return false;
   const age=s.time-a.at;
   if(age<.23||age>11.5||Math.hypot(x-a.x,z-a.z)>720*age)return false;
   return Math.abs((x-a.x)*Math.cos(a.yaw)-(z-a.z)*Math.sin(a.yaw))<.89;
 });
}
function move(s,dx,dz){
 const inYard=['valley','end','signal'].includes(s.phase);
 const minZ=s.phase==='end'?bounds.minZ:inYard?(s.camp?-40:-25):-7.6;
 const z=clamp(s.z+dz,minZ,s.phase==='exit'?13.3:s.phase==='battle'?5.4:13);
 const limit=z< -43?bounds.maxX:z>6?5.45:z<-27?5.1:z<-8?14:9;
 const x=clamp(s.x+dx,-Math.max(limit,Math.abs(s.x)),Math.max(limit,Math.abs(s.x)));
 const crossing=(u,v)=>s.phase==='end'&&v< -40&&v>=-43&&(Math.abs(u)>1.49||s.age<1)
   ||Math.abs(v-6)<.55&&(!s.opened||s.time-s.doorTime<.34||Math.abs(u)>1.94)
   ||(s.phase==='yard'||s.phase==='lock'||s.phase==='take')&&Math.hypot(u,v+4)<1.31
   ||Math.abs(v+26.9)<.6&&Math.abs(u)>2.02
   ||['cool','relay','safe','grid'].some(k=>Math.abs(u-sites[k].x)<1.76&&Math.abs(v-sites[k].z)<.87);
 if(!crossing(x,s.z)&&(!obstructed(x,s.z)||inSplit(s,x,s.z)||s.jet&&s.height>3&&s.z< -46))s.x=x;
 if(Math.abs(s.x)<=limit&&!crossing(s.x,z)&&(!obstructed(s.x,z)||inSplit(s,s.x,z)||s.jet&&s.height>3&&z< -46))s.z=z;
}
function spawn(s,x,z,ranged=false){
 s.foes.push({x,z,ranged,id:++s.serial,hp:ranged?3:2,prep:0,cd:.7,flash:0,aim:0});
}
function wave(s,send){
 if(s.arena){
   spawn(s,-5,-5);spawn(s,5,-5);spawn(s,0,-7.6,true);
   const trio=[['lancer','titan','wisp'],['harpy','medusa','oracle'],['weaver','behemoth','warden'],['reaper','runner','manta'],['warden','bastion','spire']][(s.spar||0)%5];
   s.foes.forEach((f,i)=>specialize(f,trio[i]));
   s.spar=(s.spar||0)+1;
   s.delay=0;send('arena');return;
 }
 if(s.wave===0)spawn(s,0,-7.5);
 if(s.wave===1){spawn(s,-8,-4);spawn(s,8,-4);}
 if(s.wave===2)spawn(s,0,-7.6,true);
 s.delay=0;send('wave',s.wave);
}
// Committed movement is fixed at wind-up. The telegraph still matters if
// the player moves during a rush or if a shot is interrupted by a combo.
function displace(s,f,angle,step){
 const x=f.x+Math.sin(angle)*step,z=f.z+Math.cos(angle)*step;
 const limit=z< -43?bounds.maxX-.3:z<-27?4.8:z<-8?13.5:z<6?8.5:5;
 if(Math.abs(x)>limit||z<bounds.minZ+.3||z>12.5||(z< -43)!==(f.z< -43)||
   s.phase==='battle'&&(z< -7.6||z>5.4)||obstructed(x,z,.34)&&!inSplit(s,x,z))return false;
 f.x=x;f.z=z;return true;
}
function damage(s,send,n,air=false){
 if(isWar(s))return;
 if(s.dash>0||s.height>.72&&!air){send('evade');return;}
 if(s.shield>0||s.hit>0||s.grace>0)return;
 s.hp=Math.max(0,s.hp-n);s.chain=s.buffer=s.hits=s.hitWindow=0;s.hit=.65;send('hurt');
}
function clearWave(s,send){
 s.bolts=[];Object.assign(s,moves());s.dash=s.slash=0;send('clear');
 if(s.arena){s.hp=hull(s);s.eb=MAX_EB;s.heat=0;s.delay=1.3;return;}
 if(s.wave===0){phase(s,'arc');send('program','arc');return;}
 if(s.wave===1){s.wave++;s.delay=2.3;}
 else {phase(s,'signal');send('radio');}
}
export function step(s,dt,input,send){
 if(s.hp<=0||s.siege?.reward)return;
 if(!s.active)enforceKit(s);
 const prev=s.age;
 s.time+=dt;s.age+=dt;
 if(s.scars?.some(a=>s.time-a.at>=(a.kind==='piston'?2.5:13)))
   s.scars=s.scars.filter(a=>s.time-a.at<(a.kind==='piston'?2.5:13));
 const cross=t=>prev<t&&s.age>=t;
 if(s.phase==='memory'){
   if(s.age>=70){resolveMemory(s,false);send('ready');}
   return;
 }
 if(s.phase==='draw'){
   if(cross(.53))send('release');
   if(cross(1.63))send('grip');
   if(s.age>=2.8){phase(s,'power');send('inactive');}
   return;
 }
 if(s.phase==='ignite'){
   if(cross(1.2))send('pulse');
   if(cross(2.3)){s.active=true;send('burst');}
   if(cross(3.12))send('equip');
   if(cross(5.8)&&!s.alarm){s.alarm=true;send('alarm');}
   if(s.age>=8.4){phase(s,'battle');wave(s,send);}
   return;
 }
 if(s.phase==='signal'){
   if(s.age>=11){phase(s,'valley');s.patrol=8;send('routes');}
   return;
 }
 if(s.finishing>0){
   s.height=Math.max(0,s.height-5*dt);s.finishing=Math.max(0,s.finishing-dt);
   s.slash=Math.max(0,s.slash-dt);
   if(!s.finishing)clearWave(s,send);
   return;
 }
 // One buffered gesture can bridge hit stop, a dodge and the recovery frames.
 if(input.attack||input.fist){
   s.pending=input.fist?'fist':'blade';
   s.buffer=Math.max(s.slash,s.dash)+.14;
 }
 s.hits??=0;
 s.hitWindow=Math.max(0,(s.hitWindow||0)-dt);
 if(!s.hitWindow)s.hits=0;
 if(s.freeze>0){s.freeze=Math.max(0,s.freeze-dt);return;}
 s.buffer=Math.max(0,(s.buffer||0)-dt);
 s.chain=Math.max(0,(s.chain||0)-dt);
 const priorSlash=s.slash;
 for(const k of ['cd','hit','dash','slash','grace'])s[k]=Math.max(0,s[k]-dt);
 if(s.grace>0){
   if(!Object.entries(input).some(([key,value])=>value&&key!=='run'))return;
   s.grace=0;
 }
 const {mx=0,mz=0}=input;
 const speed=Math.min(1,Math.hypot(mx,mz));
 const angle=Math.atan2(mx,mz)+s.cam;
 if(s.active){
   if(!obstructed(s.x,s.z))s.lastClear={x:s.x,z:s.z};
   reactor(s,dt,input,send);
   if(!s.jet&&s.height<.38&&obstructed(s.x,s.z)&&!inSplit(s,s.x,s.z)&&s.lastClear)Object.assign(s,s.lastClear);
 }
 if(!s.ultimate||s.ultimate.t>1.05)motion(s,dt,input,move,send,angle,speed);
 if(s.phase==='exit'&&s.z<5.34){phase(s,'yard');send('sky');}
 if(s.phase==='yard'&&!s.seen&&distance(s,sites.sword)<3.2){s.seen=true;send('found');}
 if(s.phase==='battle'&&s.delay>0){
   s.delay-=dt;if(s.delay<=0)wave(s,send);
 }
 if(s.phase==='valley'&&!s.relay){
   s.patrol-=dt;
   if(s.patrol<=0){if(s.foes.length<2)spawn(s,s.x<0?-12:12,-11);s.patrol=13;}
 }
 if(s.phase==='end'&&s.z< -43&&!s.siege){
   if(!s.arrived){s.arrived=true;send('frontier');}
   explore(s,send);
   for(const k of relays){
     const site=sites[k];
     if(!s.network[k]&&!s.guarded[k]&&distance(s,site)<18){
       s.guarded[k]=true;
       for(let i=0;i<3;i++){
         spawn(s,site.x+(i-1)*5,site.z+(i===1?-5:3),i===1);
         const f=s.foes.at(-1);specialize(f,patrolTypes[k][i]);f.post=k;
       }
       send('guards',k);
     }
   }
 }
 const old=s.heat;
 if(s.active&&(!s.ultimate||s.ultimate.t>1.05))attackStep(s,dt,input,priorSlash,obstructed,send);
 else if(s.active){
   updatePunches(s,send);
   s.foes=s.foes.filter(f=>f.hp>0);
 }
 if(s.phase==='battle'&&!s.foes.length&&!s.delay){
   s.bolts=[];s.finishing=.46;
   return;
 }
 if(old<75&&s.heat>=75)send('hot');
 if(!s.slash&&!s.dash){
   s.eb=Math.min(MAX_EB,s.eb+dt*(s.cool?4.2:2.8));
   s.heat=Math.max(0,s.heat-dt*(s.cool?32:19));
   if(old>55&&s.heat<=55)send('cooling');
 }
 s.heat=Math.min(100,s.heat);
 for(const f of s.foes){
   f.recoil=Math.max(0,(f.recoil||0)-dt);
   f.cd=Math.max(0,f.cd-dt);f.flash=Math.max(0,f.flash-dt);
   if(f.post&&distance(s,sites[f.post])>36){s.guarded[f.post]=false;f.hp=0;continue;}
   let d=distance(s,f),a=Math.atan2(s.x-f.x,s.z-f.z);
   const kit=classes[f.type],range=kit?.range??(f.ranged?8:1.4);
   const pressure=f.pressure||0;
   const power=Math.round((kit?.damage??(f.ranged?11:14))*(1+.48*pressure));
   hover(f,s,dt);
   if(f.stun>0){
     if(f.push>0){
       const d=Math.min(f.push,dt*8);
       f.push=displace(s,f,f.aim,d)?f.push-d:0;
     }
     f.stun=Math.max(0,f.stun-dt);continue;
   }
   if(tactics(f,s,dt,d,send,damage))continue;
   if(f.rush>0){
     const travel=Math.min(f.rush,dt*21);
     f.rush=displace(s,f,f.aim,travel)?f.rush-travel:0;
     if(distance(s,f)<1.26){damage(s,send,power);f.rush=0;}
     continue;
   }
   if(f.strafe>0){
     f.strafe=Math.max(0,f.strafe-dt);
     if(!displace(s,f,f.aim+f.turn,dt*9.4))f.strafe=0;
     continue;
   }
   if(f.prep>0){
     f.prep-=dt;
     if(f.prep<=0){
       if(f.type==='lancer'){
         f.rush=8.25;send('rush');
       }else if(f.ranged){
         if(['wisp','medusa','oracle'].includes(f.type)){
           f.turn=f.turn?-f.turn:(f.id%2?1:-1)*Math.PI/2;f.strafe=.37;
         }
         for(const delta of (kit?.spread??[0]))
           s.bolts.push({x:f.x,z:f.z,angle:f.aim+delta,life:3,air:s.jet,alt:altitude(f),slope:((s.jet?s.height:0)-altitude(f))/Math.max(1,d),power,speed:(f.type==='wisp'?9:6.2)*(1+.38*pressure)});
         send('fire');
       }else if(f.type==='titan'){
         if(d<range+.32)damage(s,send,power);
         send('stomp',f);
       }else if(d<range+.7&&(f.type==='warden'||Math.cos(a-f.aim)>.35))damage(s,send,power);
       if(f.type==='warden')for(let k=0;k<10;k++)s.bolts.push({x:f.x,z:f.z,angle:k*.62832,life:2.25});
       f.recoil=.29;f.cd=(f.ranged?1.65:f.type==='lancer'?1.59:1.1)*(1-.29*pressure);
     }
   }else{
     f.aim=a;
     if(d>range){
       const advance=dt*(1+.31*pressure)*(kit?.speed??(f.ranged?1.55:1.95));
       let nx=f.x+advance*Math.sin(a),nz=f.z+advance*Math.cos(a);
       if(obstructed(nx,nz,.27)&&!inSplit(s,nx,nz)){
         if(!obstructed(nx,f.z,.27)&&Math.abs(nx-f.x)>dt*.3)nz=f.z;
         else if(!obstructed(f.x,nz,.27)&&Math.abs(nz-f.z)>dt*.3)nx=f.x;
         else{nx=f.x-Math.sign(f.x)*advance;nz=f.z;}
       }
       f.x=nx;f.z=nz;
     }else if(f.cd<=0){
       f.prep=f.wind??(f.ranged?1.05:.83);send('warn',f.ranged);
     }
   }
 }
 for(const b of s.bolts){
   const travel=dt*(b.speed??6.2);
   if(b.slope)b.alt=Math.max(0,b.alt+b.slope*travel);
   b.life-=dt;b.x+=Math.sin(b.angle)*travel;b.z+=Math.cos(b.angle)*travel;
   if(obstructed(b.x,b.z,.05)&&!inSplit(s,b.x,b.z))b.life=0;
   if(b.life>0&&distance(s,b)<.58&&Math.abs(s.height-(b.alt||0))<1){damage(s,send,b.power??11,b.air);b.life=0;}
 }
 s.foes=s.foes.filter(f=>f.hp>0);
 s.bolts=s.bolts.filter(b=>b.life>0);
 if(s.hp===0)send('down');else if(s.siege)siegeTick(s,dt,spawn,send,obstructed);
}
export function recover(s){
 s.hp=hull(s);s.heat=0;s.eb=MAX_EB;s.x=0;s.z=s.phase==='battle'?-2:-15;
 s.foes=[];s.bolts=[];s.hit=s.dash=s.slash=s.cd=0;
 s.encounter=null;s.nextThreat=0;
 const siege=s.siege;
 Object.assign(s,moves(),reactorState());
 if(siege&&!siege.complete){startSiege(s,siege.wave);return;}
 s.siege=siege;
 if(s.phase==='end'){
   const post=sites[s.checkpoint];s.x=post?.x||0;s.z=post?post.z+3:-51;s.guarded={};s.cam=0;s.yaw=Math.PI;
 }
 if(s.phase==='battle')s.delay=1.6;
 else s.patrol=9;
}


function explore(s,send){
 s.cleared??={};
 const current=sectorById[s.encounter];
 if(current){
   if(!s.foes.some(f=>f.camp===current.id)){
     s.cleared[current.id]=true;
     s.hp=Math.min(hull(s),s.hp+25);s.fuel=Math.min(100,s.fuel+30);
     s.encounter=null;
     if(s.waypoint===current.id)s.waypoint=null;
     send('secured',current);
   }else if(distance(s,current)>52){
     s.foes=s.foes.filter(f=>!f.camp);s.bolts=[];s.encounter=null;
   }
   return;
 }
 if(s.foes.length)return;
 const camp=sectors.find(o=>!s.cleared[o.id]&&distance(s,o)<27);
 if(!camp)return;
 s.encounter=camp.id;
 const start=Math.atan2(s.x-camp.x,s.z-camp.z);
 camp.team.forEach((type,i)=>{
   const a=start+(i%2?1:-1)*Math.ceil(i/2)*1.25;
   spawn(s,camp.x+Math.sin(a)*7,camp.z+Math.cos(a)*7);
   const f=s.foes.at(-1);specialize(f,type);
   f.camp=camp.id;f.pressure=.15+.17*(camp.tier-1);
   f.maxHp=f.hp=Math.round(f.hp*(1+.22*(camp.tier-1)));
   f.wind*=1-.18*f.pressure;f.cd+=i*.24;
   f.skillCD=1.3+i*1.22;f.ultCD=7.9+i*2.9;
   f.aim=Math.atan2(s.x-f.x,s.z-f.z);
 });
 send('encounter',camp);
}
