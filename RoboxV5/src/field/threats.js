// The visual warning and the hit test share a frozen footprint.
// A defeated or interrupted caster takes its pending footprint with it.
export const airborne=type=>['hornet','manta','wisp','oracle','harpy','medusa'].includes(type);
export const altitude=f=>f.altitude??(airborne(f.type)?1:0);
export const eliteTypes=['oracle','weaver','harpy','medusa','behemoth'];
const beam=(x,z,angle,length,width)=>({x,z,angle,length,width});
const disk=(x,z,r,hole=0)=>({x,z,r,hole});
export function footprint(f,s,ult){
 const {x,z,type}=f,dx=s.x-x,dz=s.z-z,angle=Math.atan2(dx,dz);
 const at=(r,h)=>disk(s.x,s.z,r,h);
 if(type==='harpy'&&!ult)return ['Pençe dalışı',[beam(x,z,angle,Math.hypot(dx,dz)+3,1.56)]];
 if(['oracle','lancer','sentinel','spire','warden'].includes(type)){
   return ult?['Kırık tayf',[-.43,0,.43].map(a=>beam(x,z,angle+a,32,1.62))]:
     ['İyon ışını',[beam(x,z,angle,25,1.2)]];
 }
 if(['titan','behemoth','bastion'].includes(type)){
   return ult?['Çekirdek çöküşü',[disk(x,z,4.3),disk(x,z,15,7.8)]]:
     ['Sismik halka',[disk(x,z,10,2.7)]];
 }
 if(['medusa','manta','wisp','hornet'].includes(type)){
   return ult?['Yıldırım kafesi',[at(3.7),...Array.from({length:5},(_,j)=>disk(s.x+Math.sin(j*1.257)*7.8,s.z+Math.cos(j*1.257)*7.8,2.85))]]:
     ['Akım tuzağı',[at(3.65)]];
 }
 return ult?['Kızıl ağ',[0,Math.PI/2].map(a=>beam(s.x-Math.sin(angle+a)*14,s.z-Math.cos(angle+a)*14,angle+a,28,2.35))]:
   ['Kıskaç',[at(3.1)]];
}
export function contains(p,s){
 const x=s.x-p.x,z=s.z-p.z;
 if(p.r){const d=Math.hypot(x,z);return d<=p.r&&d>=p.hole;}
 const sn=Math.sin(p.angle),cs=Math.cos(p.angle),u=x*sn+z*cs;
 return u>=0&&u<=p.length&&Math.abs(x*cs-z*sn)<=p.width;
}
export function hover(f,s,dt){
 if(!airborne(f.type))return;
 const special=eliteTypes.includes(f.type);
 const dive=f.type==='harpy'&&(f.rush>0||f.recoil>0);
 const h=dive?.36:!special?1:f.type==='medusa'?2.1:f.type==='harpy'?2.66:1.8;
 const desired=h+.24*Math.sin(s.time*3.6+f.id);
 f.altitude=desired+(altitude(f)-desired)*Math.exp(-dt*(dive?22:2.55));
}
export function tactics(f,s,dt,d,send,damage){
 if(f.cast){
   const a=f.cast;
   a.t+=dt;
   if(!a.fired&&a.t>=a.wind){
     a.fired=true;
     const vertical=a.ult||a.electric;
     if(a.zones.some(p=>contains(p,s))&&(!vertical||s.height<=5.5||Math.abs(s.height-a.height)<2.2))
       damage(s,send,a.damage,vertical);
     if(a.dive){
       f.rush=a.zones[0].length;f.cast=null;
     }
     f.recoil=.29;f.cd=a.ult?1.48:.97;
     send('eruption',a);
   }
   if(a.t>a.wind+.52)f.cast=null;
   return true;
 }
 if(!f.type||s.phase!=='end'&&!s.arena)return false;
 const pressure=f.pressure||0;
 f.fight=(f.fight||0)+dt;
 f.skillCD=(f.skillCD??(1.65+.43*(f.id%4)))-dt;
 f.ultCD=(f.ultCD??(8.7+f.id%4))-dt;
 const ult=f.ultCD<=0||(!f.unleashed&&f.fight>3.9&&f.hp<=f.maxHp*.48);
 if(d>20||f.prep>0||f.rush>0||f.strafe>0||s.time<(s.nextThreat||0)||!ult&&f.skillCD>0)return false;
 if(s.foes.some(o=>o.cast&&!o.cast.fired))return false;
 const [name,zones]=footprint(f,s,ult);
 f.aim=Math.atan2(s.x-f.x,s.z-f.z);
 f.cast={name,zones,t:0,wind:(ult?1.85:1.17)*(1-.16*pressure),ult,height:s.height,
   dive:!ult&&f.type==='harpy',electric:airborne(f.type)&&f.type!=='harpy',
   damage:Math.round((ult?34:16)*(1+.52*pressure))};
 if(ult){f.unleashed=true;f.ultCD=14-4*pressure;}
 f.skillCD=6.3-1.5*pressure;
 s.nextThreat=s.time+f.cast.wind+(ult?1.5:.79)-pressure*.36;
 send('telegraph',f);
 return true;
}
