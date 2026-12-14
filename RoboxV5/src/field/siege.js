import {airborne,eliteTypes} from './threats.js';
import {bounds} from './land.js';
import {heading} from './moves.js';
import {MAX_EB,fieldKit,enforceKit,warTime,WAR_COOLDOWN,isWar,hull,rank,chargeRate,cutRange,ultimateCost} from './upgrades.js';

// Counts stay decimal strings in JSON. A squad is one linked formation with
// a common core. No loop or allocation is proportional to the wave size.
export const population=wave=>(1n<<BigInt(wave-1)).toString();
export const shortCount=n=>n.length<=6?n:n.slice(0,1)+','+n.slice(1,3)+' × 10^'+(n.length-1);
export const reactorState=()=>({fuel:100,regen:0,jet:false,ultimate:null,queued:null,medic:0,siege:null});
export const classes={
 runner:{name:'Pençe',hp:4,speed:3.75,range:1.82,wind:.51,damage:9},
 bastion:{name:'Kale',hp:13,speed:1.19,range:2.9,wind:1.28,damage:23},
 hornet:{name:'Eşek arısı',hp:5,speed:2.47,range:10,wind:.87,damage:8},
 sentinel:{name:'Gözcü',hp:7,speed:1.68,range:8,wind:1.06,damage:11,spread:[-.19,0,.19]},
 manta:{name:'Vatoz',hp:7,speed:3.1,range:12,wind:1.24,damage:7,spread:[-.34,-.17,0,.17,.34]},
 reaper:{name:'Orakçı',hp:10,speed:3.25,range:2.63,wind:.75,damage:17},
 spire:{name:'Diken',hp:12,speed:1.75,range:14,wind:1.44,damage:16,spread:[-.065,.065]},
 lancer:{name:'Mahmuz',hp:11,speed:3.72,range:7.5,wind:.82,damage:19},
 wisp:{name:'Hayalet',hp:9,speed:3.42,range:11,wind:.86,damage:10,spread:[-.106,.106]},
 titan:{name:'Dev',hp:23,speed:1.91,range:4.38,wind:1.41,damage:29},
 oracle:{name:'Prizma',hp:17,speed:3.45,range:13,wind:1.09,damage:12,spread:[-.25,0,.25]},
 medusa:{name:'Medüz',hp:15,speed:2.8,range:9.5,wind:1.21,damage:11,spread:[-.32,-.16,0,.16,.32]},
 harpy:{name:'Kül Kanat',hp:13,speed:5.2,range:2.4,wind:.68,damage:16},
 weaver:{name:'Dokumacı',hp:22,speed:4.3,range:3.2,wind:.74,damage:18},
 behemoth:{name:'Körük',hp:44,speed:2.16,range:4.2,wind:1.23,damage:27},
 warden:{name:'Muhafız',hp:28,speed:2.18,range:3.28,wind:1.13,damage:26}
};
export function specialize(f,type){
 const a=classes[type];
 if(airborne(type))f.altitude=eliteTypes.includes(type)?8.8:1;
 Object.assign(f,{type,hp:a.hp,maxHp:a.hp,ranged:type==='hornet'||!!a.spread,wind:a.wind});
}
const ranks=['runner','bastion','sentinel','hornet','reaper','manta','spire','lancer','wisp','titan',...eliteTypes];
const dispatches={
 4:'Mahmuz çizgisini gösterince yana kaç. Atılış sırasında yön değiştiremez.',
 6:'Hayalet atıştan sonra yana süzülür. Yeni konumuna doğru kesiş yap.',
 8:'Dev darbeye hazırlanırken zırhlanır. Dikey bitirişle hazırlığını boz veya kırmızı çemberden çık.',
 1:'“R–04, o çağrıyı biz gönderdik. Kapıyı açınca merkez de bizi duydu. Tahliye trenini koru.”',
 2:'Merkez, hurda birimlerini tek bir sinir ağına bağlamış. Her kümenin ortak bir çekirdeği var.',
 5:'“İlk vagon çıktı. Şu kırmızı işaretleri görüyor musun? Bunlar fabrikanın eski işçileri.”',
 10:'“Ustan burada bir yol bırakmış. Son vagon geçene kadar kapıyı açık tut.”',
 25:'Robox bir kayıt buldu. “Onları kapatmak için her gövdeye ulaşman gerekmiyor. Ortak sinyali kes.”',
 100:'“Dış raylara ulaştık. Kalanlar için senin açtığın yolu ışıklarla işaretledik.”',
 500:'Sığınak sessiz. Bir çocuğun sesi geri dönüyor. “Işıklarını görebiliyorum, R–04.”',
 999:'Son bağlantı. Kılıçtaki desen ile kapının üzerindeki işaret aynı. Sinyali şimdi kes.'
};
export function startSiege(s,wave=1){
 s.siege={wave,start:s.time,total:population(wave),remaining:population(wave),waiting:1.5,complete:false};
 s.foes=[];s.bolts=[];s.bolas=[];s.jet=false;s.fuel=100;s.eb=MAX_EB;s.hp=hull(s);s.heat=0;
 if(Math.hypot(s.x+12,s.z+278)>4){s.x=-12;s.z=-270;}
 s.height=s.vy=0;
}
// Search in a spiral so that a squad can also flank near cliffs and inside the factory.
function flank(s,a,r,wall){
 for(let j=0;j<36;j++){
   const angle=a+j*2.4,d=r*(1-.18*Math.floor(j/12));
   const x=s.x+Math.sin(angle)*d,z=s.z+Math.cos(angle)*d;
   const limit=z< -43?bounds.maxX-1:z<-27?4.7:z<-8?13.5:z<6?8.5:5;
   if(z<bounds.minZ+1||z>12.5||Math.abs(x)>limit||wall(x,z,.55))continue;
   if((z< -43)!==(s.z< -43)||s.foes.some(f=>Math.hypot(x-f.x,z-f.z)<1.5))continue;
   return {x,z};
 }
 return null;
}
export function siegeTick(s,dt,spawn,send,wall){
 const w=s.siege;
 if(!w||w.complete)return;
 if(w.waiting>0){
   w.waiting=Math.max(0,w.waiting-dt);
   if(w.waiting)return;
   const count=BigInt(w.total),size=Number(count>10n?10n:count);
   for(let i=0;i<size;i++){
     const a=Math.PI+i*2*Math.PI/size+(w.wave%3-1)*.27;
     const radius=8.7+1.6*(i%3);
     const p=flank(s,a,radius,wall)??flank(s,a,6,wall);
     if(!p){w.waiting=.25;s.foes=[];return;}
     spawn(s,p.x,p.z);
     const f=s.foes.at(-1);
     const unlocked=w.wave>=10?Math.min(ranks.length,11+Math.floor((w.wave-10)/2)):w.wave>=8?10:w.wave>=6?9:w.wave>=4?8:7;
     const kind=i===0&&w.wave%5===0?'warden':i===1&&w.wave>=10&&w.wave<=18&&w.wave%2===0?eliteTypes[(w.wave-10)/2]:ranks[(i+w.wave-1)%unlocked];
     specialize(f,kind);
     const tier=Math.log2(1+(w.wave-1)/4);
     f.hp+=Math.floor(3*tier+(w.wave-1)/18);
     f.pressure=Math.min(1,tier/6);
     f.wind*=1-.24*f.pressure;
     f.cd+=i*.061;
     f.maxHp=f.hp;f.aim=Math.atan2(s.x-f.x,s.z-f.z);
     f.count=(count/BigInt(size)+(BigInt(i)<count%BigInt(size)?1n:0n)).toString();
   }
   send('invasion',dispatches[w.wave]||(w.wave%5===0?'Muhafız ağır birimleri yönlendiriyor.':''));
   return;
 }
 for(const f of s.foes){
   const d=Math.hypot(s.x-f.x,s.z-f.z);
   f.stalled=d>classes[f.type].range+.5&&d>=(f.distance??Infinity)-dt*.18?(f.stalled||0)+dt:0;
   f.distance=d;
   if(d>37||f.stalled>4||(s.z< -43)!==(f.z< -43)){
     const p=flank(s,f.id*2.4,15,wall)??flank(s,f.id*2.4,8,wall);
     if(p)Object.assign(f,p,{aim:Math.atan2(s.x-p.x,s.z-p.z),prep:0,rush:0,strafe:0,cast:null,cd:1,stalled:0});
   }
 }
 w.remaining=s.foes.reduce((n,f)=>n+BigInt(f.count),0n).toString();
 if(s.foes.length)return;
 s.bolts=[];s.bolas=[];
 if(w.wave===999){w.complete=true;send('rescued');return;}
 w.wave++;w.remaining=w.total=population(w.wave);
 w.waiting=3.3;s.heat=Math.max(0,s.heat-45);s.eb=MAX_EB;
 if((w.wave-1)%5===0){w.reward='robot';send('upgrade');}
 else send('nextWave');
}
export function reactor(s,dt,input,send){
 if(!fieldKit(s)){enforceKit(s);return;}
 if(input.war&&s.time>=(s.warReady||0)){
   s.warEnd=s.time+warTime(s);s.warReady=s.warEnd+WAR_COOLDOWN;
   send('overload');
 }
 const war=isWar(s);
 if(war){
   s.hp=hull(s);s.eb=MAX_EB;s.heat=s.cd=s.waveCD=s.medic=s.hit=0;
 }
 if(s.warEnd&&!war){s.warEnd=0;s.queued=null;send('cooloff');}
 s.shield=Math.max(0,(s.shield||0)-dt);
 s.medic=Math.max(0,s.medic-dt);
 s.regen=Math.max(0,s.regen-dt);
 // A charged release in overload sweeps the forward half of the map.
 const sweep=war&&!input.hold&&s.charge>=.78;
 if(sweep)s.charge=0;
 let requested=sweep?'horizon':input.quake?'quake':input.skycut?'skycut':null;
 if(s.ultimate){
   const a=s.ultimate;
   if(war&&requested)s.queued=requested;
   a.t+=dt;
   if(a.t>=.58&&!a.fired){
     a.fired=true;
     s.scars=[...(s.scars||[]),{kind:a.kind,x:a.x,z:a.z,yaw:a.yaw,height:a.height??0,at:s.time}].slice(-8);
     const quake=a.kind==='quake';
     for(const f of s.foes){
       const x=f.x-a.x,z=f.z-a.z;
       const side=x*Math.cos(a.yaw)-z*Math.sin(a.yaw);
       const ahead=x*Math.sin(a.yaw)+z*Math.cos(a.yaw);
       if(quake||ahead>=-.1&&(a.kind==='horizon'||Math.abs(side)<cutRange(s))){
         f.hp=0;send('break',f);
       }
     }
     s.foes=s.foes.filter(f=>f.hp>0);s.bolts=[];
     send(quake?'rupture':a.kind);
   }
   if(a.t<=1.96){
     if(s.jet)burnJet(s,dt,send);
     return;
   }
   s.ultimate=null;
   if(war&&s.queued)requested=s.queued;
   s.queued=null;
 }
 const spend=amount=>{
   if(war)return true;
   if(s.fuel<amount){send('reserve');return false;}
   s.fuel-=amount;s.regen=1.8;return true;
 };
 if(input.jet){
   if(s.jet){s.jet=false;s.vy=0;}
   else if(spend(3)){s.jet=true;s.liftoff=s.height<2;s.vy=0;send('takeoff');}
 }
 if(input.heal&&s.medic<=0&&s.hp<hull(s)){
   const amount=Math.min(38,hull(s)-s.hp);
   if(spend(Math.ceil(amount*.65))){
     s.hp+=amount;s.medic=1.12;send('restore');
   }
 }
 if(requested&&(war||spend(ultimateCost(s,requested)))){
   s.yaw=heading(s);
   s.ultimate={kind:requested,t:0,x:s.x,z:s.z,yaw:s.yaw,height:s.height};
   if(!s.jet)s.height=0;
   s.vy=s.slash=s.charge=s.fistCharge=s.dash=s.dashLink=s.chain=s.buffer=0;s.ringSwing=false;
   s.shield=Math.max(s.shield,1.15+(requested==='quake'?.5*rank(s,'quake'):0));send('ultimate');
 }
 if(s.jet)burnJet(s,dt,send);
 else if(!s.regen)s.fuel=Math.min(100,s.fuel+dt*chargeRate(s));
}
function burnJet(s,dt,send){
 if(isWar(s))return;
 s.fuel=Math.max(0,s.fuel-dt*5.25);s.regen=1.2;
 if(!s.fuel){s.jet=false;s.vy=0;send('reserve');}
}
