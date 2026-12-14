import * as T from 'three';
import {box,mesh,tube,iron,ivory,rust} from './works.js';

export const hues={oracle:0x63ffff,medusa:0xc489ff,harpy:0xff6026,weaver:0x7fff96,behemoth:0xffb143};
const tau=2*Math.PI;
export function shell(g,type,eye){
 const cone=(c,x,y,z,r,h)=>mesh(g,new T.ConeGeometry(r,h,6),c,x,y,z);
 const gem=(c,x,y,z,r)=>mesh(g,new T.OctahedronGeometry(r),c,x,y,z);
 const hoop=(c,x,y,z,r,w)=>mesh(g,new T.TorusGeometry(r,w,6,32),c,x,y,z);
 if(type==='oracle'){
   gem(0x1c3448,0,0,0,.93);
   hoop(ivory,0,0,0,1.02,.1);
   hoop(eye,0,0,.12,.94,.037);
   gem(eye,0,0,.72,.41);
   for(let k=0;k<12;k++){
     const a=k*tau/12;
     cone(k%3?0x44849c:ivory,Math.sin(a)*1.29,Math.cos(a)*1.29,0,.21,k%3?.61:1.17).rotation.z=-a;
     gem(eye,Math.sin(a)*1.24,Math.cos(a)*1.24,.18,.09);
   }
 }else if(type==='medusa'){
   mesh(g,new T.SphereGeometry(1.19,12,7,0,tau,0,1.62),0x493362,0,.09,0);
   for(let j=0;j<3;j++)hoop(j===1?ivory:eye,0,.08+.21*j,0,1.2-j*.029,.058).rotation.x=Math.PI/2;
   for(let j=0;j<9;j++){
     const a=tau*j/9,x=Math.cos(a),z=Math.sin(a);
     gem(eye,x,.61,z,.15);
     for(let k=0;k<5;k++){
       const r=.8+.19*Math.sin(k+j);
       gem(k%2?eye:0x634d81,x*r,-.18-k*.31,z*r,.149).scale.y=1.67;
     }
   }
 }else if(type==='harpy'){
   gem(0x472732,0,0,0,.85).scale.z=1.6;
   cone(0xffdaa2,0,-.1,1.11,.32,.97).rotation.x=1.82;
   for(let i=-1;i<=1;i++)cone(iron,i*.22,-.17,-1.2,.18,1.8).rotation.x=-1.43;
   for(const side of [-1,1]){
     gem(eye,side*.26,.21,.79,.145);
     for(let i=0;i<6;i++){
       const x=side*(.63+i*.38),y=.16+i*.117,z=-i*.18;
       box(g,i%2?rust:0x522431,x,y,z,.53,.182,2.28-i*.2).rotation.set(-.21,-side*.43,side*.31);
       box(g,eye,x,y+.13,z+.18,.11,.06,1.78-i*.22).rotation.set(-.21,-side*.43,side*.31);
       cone(0xdec1a0,x,y,z-.9,.149,1.31).rotation.x=-1.29;
     }
   }
 }else if(type==='weaver'){
   gem(0x235043,0,.03,0,.87).scale.z=1.46;
   for(const side of [-1,1]){
     for(let i=0;i<4;i++){
       const z=(i-1.5)*.52;
       box(g,0x346453,side*.98,.13,z,1.26,.2,.23).rotation.z=side*.34;
       box(g,iron,side*1.69,-.27,z*1.5,.22,1.6,.22).rotation.z=side*.35;
       gem(eye,side*1.41,.31,z*1.3,.16);
       gem(eye,side*(.1+i*.11),.06,.95-.1*i,.09);
     }
     cone(ivory,side*.51,-.22,1.04,.18,1.06).rotation.x=1.94;
   }
 }else{
   box(g,0x48302b,0,0,0,2.23,2.29,1.61);
   for(let k=0;k<3;k++)hoop(k%2?eye:iron,0,.16,.84,.73-.17*k,.108);
   gem(eye,0,.16,.87,.42);
   for(const side of [-1,1]){
     box(g,rust,side*1.46,.1,0,.91,2.24,1.7).rotation.z=.17*side;
     for(let k=0;k<4;k++)box(g,k%2?ivory:eye,side*1.5,.8-k*.34,.87,.96,.1,.09);
     tube(g,iron,side*1.15,1.1,-.59,.32,2.63);
     tube(g,eye,side*1.15,2.37,-.59,.327,.13);
     box(g,iron,side*1.78,-.93,.61,.94,1.22,1.52);
     cone(ivory,side*.62,1.6,.37,.23,1.21).rotation.z=-.49*side;
   }
 }
}
