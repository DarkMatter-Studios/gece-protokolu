import {shatter,fracture} from './fault.js';
import * as T from 'three';
import {weatheredSteel} from '../scene/biomes/scrapyard.js';
import {sites,cover} from './state.js';
const V=T.Vector3;
export const red=0xff3425, ivory=0xfff1cf, iron=0x26272a, ash=0x707174, rust=0x893c29, ice=0x91eeff;
export function group(parent,x=0,y=0,z=0){
 const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
}
export function mesh(g,geo,color,x,y,z,lit=false){
 const mat=color.isMaterial?color:lit?new T.MeshBasicMaterial({color,toneMapped:false}):new T.MeshStandardMaterial({color,roughness:.52,metalness:.27});
 const m=new T.Mesh(geo,mat);m.position.set(x,y,z);g.add(m);return m;
}
export const box=(g,c,x,y,z,w,h,d,l)=>mesh(g,new T.BoxGeometry(w,h,d),c,x,y,z,l);
export const tube=(g,c,x,y,z,r,h,l)=>mesh(g,new T.CylinderGeometry(r,r,h,12),c,x,y,z,l);
export function ring(g,c,x,y,z,r,thick=.018){
 const m=mesh(g,new T.RingGeometry(r-thick,r,48),c,x,y,z,true);
 m.material.side=T.DoubleSide;m.rotation.x=-Math.PI/2;return m;
}
export function sign(g,text,x,y,z,w,h,fg='#ffe9ce',bg='#1e2023'){
 const cv=document.createElement('canvas');cv.width=768;cv.height=Math.max(72,Math.round(768*h/w));
 const ctx=cv.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,cv.width,cv.height);
 ctx.font='bold '+Math.floor(cv.height*.63)+'px Consolas, monospace';ctx.textBaseline='middle';ctx.textAlign='center';
 ctx.fillStyle=fg;ctx.fillText(text,384,cv.height*.54,716);
 const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
 return mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}),x,y,z);
}
export function shadow(g,size){
 const m=mesh(g,new T.CircleGeometry(size,24),new T.MeshBasicMaterial({color:0x0c0809,transparent:true,opacity:.52,depthWrite:false}),0,.026,0);
 m.rotation.x=-Math.PI/2;return m;
}

export function buildWorks(scene){
 const yard=group(scene),building=group(scene),gates=group(scene),roof=group(scene);
 let seed=109;
 const rand=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
 const surface=weatheredSteel();
 const metal=new T.MeshStandardMaterial({map:surface,roughness:.69,metalness:.16});
 const enamel=new T.MeshStandardMaterial({roughness:.43,metalness:.26});
 const glow=new T.MeshBasicMaterial({toneMapped:false});
 const geo=[new T.BoxGeometry(),new T.CylinderGeometry(.5,.5,1,10),new T.BoxGeometry(),new T.BoxGeometry()];
 const batches=new Map();
 function part(g,k,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
   if(!batches.has(g))batches.set(g,[[],[],[],[]]);
   const mat=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz));
   mat.scale(new V(w,h,d)).setPosition(x,y,z);
   batches.get(g)[k].push([mat,new T.Color(c)]);
 }
 const plate=(...p)=>part(yard,0,...p), beam=(...p)=>part(yard,2,...p), lamp=(...p)=>part(yard,3,...p);
 const pipe=(...p)=>part(yard,1,...p);
 const floor=group(scene),floorMat=metal.clone(),quake=shatter(floorMat);
 for(let i=-8;i<=8;i++)for(let j=-21;j<8;j++){
   const x=i*2,z=j*2+1;
   const inside=z>6;
   const shade=inside?[0xa19890,0x827971]:[0x96989a,0x797b7c,0x888789,0x979292];
   part(floor,0,shade[Math.floor(rand()*shade.length)],x,-.11,z,1.99,.22,1.99);
   if(!inside&&(i*7+j)%3===0){
     for(const a of [-1,1])for(const b of [-1,1])
       part(floor,2,iron,x+.86*a,.009,z+.87*b,.064,.011,.074);
   }
   if(!inside&&j%3===0&&Math.abs(i)>1){
     for(let k=-3;k<=3;k++)part(floor,2,iron,x+k*.104,.009,z,.057,.015,.47);
   }
   if(Math.abs(i)===1){
     part(floor,2,inside?rust:0xc1a369,x,.006,z,.075,.01,1.98);
     part(floor,2,iron,x+Math.sign(i)*.37,.006,z,.135,.01,1.98);
     part(floor,2,ash,x+Math.sign(i)*.37,.013,z,.04,.006,1.98);
   }
   if(i===0&&j%2===0)for(const a of [-1,1])part(floor,2,0xd6d3bd,a*.2,.009,z,.48,.015,.085,0,-a*.52);
 }
 for(const a of [-1,1]){
   for(let j=0;j<5;j++){
     const z=6.5+j*2;
     part(building,0,ash,a*6.28,2.6,z,1,5.3,2);
     part(building,2,iron,a*5.65,2.35,z,.4,5,.43);
     part(building,3,red,a*5.44,1.83,z,.03,2.7,.12);
     part(building,2,iron,a*5.38,.34,z,.58,.68,1.96);
     part(building,3,ivory,a*5.07,.46,z,.06,.06,.82);
     for(let k=0;k<3;k++)part(building,1,k===1?rust:iron,a*5.57,3.7+k*.31,z,.24,2.02,.24,Math.PI/2);
     part(roof,0,ash,a*3,5.02,z,6,.18,2);
     part(roof,2,iron,a*3,4.68,z,.25,.46,1.97);
     part(roof,3,ivory,a*2.35,4.84,z,.24,.11,1.5);
   }
   for(let i=0;i<5;i++){
     part(gates,0,0x555356,a*(3.45+i*2.3),3.36,6,2.3,7.3,.45);
     part(gates,2,iron,a*(3.45+i*2.3),3.36,6,.26,7.4,.85);
   }
   part(gates,2,iron,2.35*a,2,6,.41,4,.92);
   part(gates,3,red,2.35*a,1.98,6.48,.095,3.5,.025);
   part(gates,3,red,2.35*a,1.98,5.52,.095,3.5,.025);
 }
 part(gates,0,iron,0,5.45,6,4.72,3.16,.62);
 sign(gates,'DMS   /   04     ÇIKIŞ',0,4.27,6.35,4.2,.59);
 sign(gates,'SÖKÜM    /    04',0,4.27,5.65,4.2,.59).rotation.y=Math.PI;
 const door=group(gates,0,0,6);
 for(let j=0;j<11;j++)part(door,0,j===4?rust:ash,0,.18+j*.36,0,4.39,.351,.3);
 for(let j=-6;j<=6;j++)part(door,2,j%2?iron:0xffb53c,j*.31,.22,.161,.23,.34,.031,0,0,.4);
 sign(door,'04',0,2,.162,1.32,.96);
 const back=group(building,0,0,15);
 for(let j=-3;j<=3;j++){
   part(back,0,ash,j*1.9,2.57,0,1.87,5.3,.27);
   part(back,2,iron,j*1.9,2.44,-.22,.14,5.1,.3);
   for(const h of [.5,3.6])part(back,3,h<1?red:ivory,j*1.9,h,-.38,1.35,.055,.04);
 }
 const badge=sign(back,'DARK MATTER STUDIOS',0,2.36,-.42,4.28,.49);
 badge.rotation.y= Math.PI;
 const mirror=group(building,0,0,8);
 for(const a of [-1,1]){
   part(mirror,2,iron,a*2,1.64,0,.16,3.35,.14);
   part(mirror,3,ivory,a*1.935,1.6,.085,.028,3.15,.012);
 }
 for(const h of [.06,3.23])part(mirror,2,iron,0,h,0,4,.13,.13);
 mesh(mirror,new T.PlaneGeometry(3.84,3.1),new T.MeshBasicMaterial({color:0x9fc7ce,transparent:true,opacity:.22,depthWrite:false}),0,1.64,0);
 // Distant smelters, chimney rings, stacks and suspended power cables.
 for(let i=0;i<70;i++){
   const a=rand()*6.28,r=31+rand()*26,x=Math.cos(a)*r,z=-12+Math.sin(a)*r*1.32;
   const h=rand()*19+3,w=rand()*6+1.6;
   if(z< -34)continue;
   plate(0x47494f,x,h*.5,z,w,h,w*.87);
   for(let k=0;k<4;k++)beam(iron,x,h-k*1.1,z,w+.2,.17,w*.87+.2);
   if(i%3){
     pipe(ash,x,h+3,z,1.26,9,1.26);
     for(let n=0;n<3;n++)pipe(rust,x,h+7-n*1.3,z,1.3,.52,1.3);
     lamp(red,x,h+7.55,z,.26,.28,.26);
   }
 }
 for(const a of [-1,1]){
   for(let j=0;j<13;j++){
     const z=5-j*4, x=a*(z>-8?10.3:z<-26?7:15.4);
     const h=1.7+rand()*2.7;
     plate(0x625f61,x,h/2,z,1.65,h,3.97);
     for(let n=0;n<4;n++)beam(iron,x-a*.86,h/2,z+n-1.5,.14,h,.18);
     beam(iron,x,h,z,1.9,.24,4.1);
     lamp(j%2?red:ivory,x-a*.99,h-.43,z,.1,.09,1.92);
     if(j%3===0){
       const top=new V(x,8,z),next=new V(x,8,z-12);
       beam(iron,x,4,z,.42,8,.42);beam(iron,x,8,z,2.5,.22,.23);
       for(const dx of [-.8,.8]){
         const path=new T.CatmullRomCurve3([top,new V(x,6+dx*.52,z-6),next]);
         mesh(yard,new T.TubeGeometry(path,14,.043,4),iron,dx,0,0);
       }
     }
     for(let i=0;i<18;i++){
       const b=rand()*1.6;
       plate([iron,ash,rust,0x564438][i%4],x-a*b,.1+rand()*.4,z+rand()*3-1.5,rand()*1.4+.25,.22,.4,rand(),rand()*4,rand()-.5);
     }
   }
   for(const z of [-27,-12,-6,4]){
     const x=a*(z===-12?13:8);
     for(const h of [0,1,2])pipe(h===1?rust:iron,x,h*.55,z,1.05,.54,1.05);
     beam(iron,x,3.6,z,.32,6.3,.32);lamp(ivory,x,6.36,z,.76,.22,.63);
   }
   for(let j=0;j<2;j++){
     const x=a*5.8,z=-5-j*1.35;
     pipe(iron,x,.31,z,.42,.62,.42);
     for(const k of [-1,1])plate(k===1?0xbab5aa:ash,x,1.25+k*.35,z,1.01,.65,.36,0,.24,.05*k);
   }
 }
 // Gantries frame the two routes and the transfer line.
 for(const z of [-13,-28]){
   const w=z===-13?12:6;
   for(const a of [-1,1]){
     beam(iron,w*a,4,z,.56,8,.58);
     for(let j=0;j<5;j++)beam(rust,w*a,j*1.38+1.3,z,.69,.21,.73);
     if(a===1)for(const h of [6.8,8])beam(iron,0,h,z,w*2+.8,.24,.52);
     if(a===1)for(let j=-w;j<w;j+=2){
       beam(0x574849,j+1,7.4,z+.14,.15,2.34,.16,0,0,(j%4?-1:1)*1.03);
       lamp(j%4?red:ivory,j+1,6.6,z,.67,.06,.26);
     }
     pipe(0x743831,0,8.46,z+a*.42,.61,w*2+.74,.61,0,0,Math.PI/2);
   }
 }
 sign(yard,'01   ‹    HURDA VADİSİ    ›   02',0,7.46,-12.62,7.9,.96);
 // Empty transit stop, damaged benches and a decommissioned service unit.
 for(const a of [-1,1]){
   const x=12*a;
   beam(ash,x,2.81,-23,4.58,.12,1.95);
   for(const b of [-1,1])beam(iron,x+2*b,1.42,-23.5,.14,2.84,.14);
   lamp(ivory,x,2.698,-23,2.21,.063,.09);
   beam(iron,x,1.28,-23.65,3.96,2.45,.23);
   for(let j=0;j<3;j++){
     beam(ash,x,.56,-22.83-j*.28,3.83,.13,.21);
     beam(ash,x,.81+j*.26,-23.41,3.83,.17,.13);
   }
   sign(yard,'DMS     /     PERSONEL',x,1.96,-23.49,3.72,.46);
   plate(ash,x+1.5,.92,-23.1,.46,.63,.31,.12,0,-.4);
   beam(iron,x+1.58,1.27,-23,.48,.32,.35,.18,0,-.3);
 }
 for(const [x,z,w,d] of cover){
   plate(0x514d49,x,.66,z,w,1.3,d);
   for(const h of [.11,1.21])beam(iron,x,h,z,w+.085,.17,d+.08);
   for(let j=-3;j<=3;j++)beam(iron,x+j*.19,.68,z,.063,.88,d+.021);
   for(const k of [-1,1])for(const j of [-1,1])beam(ash,x+w*.448*k,.71,z+d*.46*j,.14,1.42,.14);
   for(let j=0;j<6;j++)beam(j%2?iron:0xe49747,x-.42+j*.165,1.225,z+d*.5+.045,.12,.14,.024,0,0,.45);
   for(const b of [-1,1]){
     beam(ash,x+w*.35*b,.69,z,.16,1.39,d+.09);
     beam(rust,x,.7,z,w+.03,.22,d+.03);
     lamp(ivory,x+w*.35*b,1.41,z,.04,.01,d*.72);
   }
 }
 const base=sites.sword;
 for(const [h,r] of [[.08,1.6],[.21,1.27],[.38,.82]])pipe(iron,base.x,h,base.z,r*2,.21,r*2);
 for(let i=0;i<12;i++){
   const a=i*Math.PI/6;
   beam(i%3?ash:rust,Math.sin(a)*1.08,.35,-4+Math.cos(a)*1.08,.27,.17,.35,0,a);
   lamp(ivory,Math.sin(a)*1.45,.196,-4+Math.cos(a)*1.45,.075,.03,.22,0,a);
 }
 ring(yard,red,0,.324,-4,1.22,.024);
 sign(yard,'DMS     /     R-04',0,.285,-2.72,1.18,.21);
 const stations={};
 for(const [id,tone,txt] of [['cool',ice,'01   /   SOĞUTMA'],['relay',red,'02   /   RÖLE'],['safe',ivory,'03   /   BAKIM'],['grid',ice,'04   /   İLETİM'],['shelter',ivory,'05   /   GEÇİT']]){
   const {x,z}=sites[id];
   const g=group(yard,x,0,z);
   if(id==='shelter'){stations[id]=box(g,ivory,0,4,-.44,3.65,.08,.05,true);continue;}
   plate(iron,x,1.2,z,3,2.4,1.15);
   for(const a of [-1,1]){
     pipe(ash,x+a*1.4,1.7,z,.45,3.4,.45);
     for(const h of [.4,2.5,3.2])pipe(rust,x+a*1.4,h,z,.55,.25,.55);
   }
   sign(g,txt,0,2,.62,2.55,.46);
   stations[id]=box(g,tone,0,1.34,.61,1.6,.13,.05,true);
   for(let i=0;i<7;i++)beam(ash,x-.57+i*.19,.67,z+.6,.075,.68,.11);
   if(id==='relay'){
     beam(iron,x,4.33,z,.28,5,.28);
     const dish=tube(g,ash,0,5.71,0,1.2,.23);dish.rotation.x=.84;
     box(g,red,0,6.5,.72,.25,.18,.25,true);
   }
   if(id==='cool')for(const a of [-1,1])pipe(ash,x+2*a,2.05,z,1,4.1,1);
   ring(g,tone,0,.028,0,2.1,.044);
 }
 const hatch=group(yard,0,0,-41.4);
 for(const a of [-1,1]){
   plate(0x4c4849,5.1*a,3.1,-41.5,6.2,6.25,1);
   beam(iron,2.2*a,2.4,-40.8,.47,5,.65);
   lamp(ivory,2.1*a,2.4,-40.45,.073,4.62,.04);
 }
 part(hatch,0,iron,0,2,.54,4.2,4,.6);
 for(let i=0;i<10;i++)part(hatch,2,ash,0,i*.42,.85,4.1,.09,.11);
 plate(iron,0,4.8,-41,4.2,1.66,.98);
 sign(yard,'SIĞINAK   /   07',0,4.55,-40.47,3.6,.62);
 const barrier=group(yard,0,0,-26.9);
 for(const a of [-1,1]){
   plate(iron,a*8.8,2,-27,12.4,4,.46);
   part(barrier,0,ash,a*1.3,1.6,0,2.6,3.22,.43);
   part(barrier,3,red,a*1.3,1,0,2.6,.076,.51);
 }
 sign(barrier,'İLETİM   /   KAPALI',0,2,.23,4,.55);
 // Merge static architecture by material, leaving operable groups independent.
 for(const [g,sets] of batches)sets.forEach((parts,i)=>{
   if(!parts.length)return;
   const inst=new T.InstancedMesh(geo[i],g===floor?floorMat:[metal,enamel,enamel,glow][i],parts.length);
   parts.forEach(([mat,col],j)=>{inst.setMatrixAt(j,mat);inst.setColorAt(j,col);});
   inst.receiveShadow=true;g.add(inst);
 });
 const split=fracture([yard,building,roof,gates]);
 return {split,quake,yard,building,roof,back,hatch,gates,door,mirror,stations,barrier};
}
