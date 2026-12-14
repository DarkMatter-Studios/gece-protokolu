import * as T from 'three';
import {anchors,landHeight as height,roadDistance,sectors,seeded} from './land.js';
const tau=Math.PI*2;
export const biomes={
 prism:['Kristal bozkır',0x234652,0x49959c,0x69ffff,0x488a9d,0x101641],
 bones:['Buzul',0x687597,0xc4e6f1,0xcafaff,0xadc9e6,0x243654],
 forge:['Yanardağ',0x221b22,0x572426,0xff491a,0x923128,0x180e19],
 yard:['Pas bataklığı',0x2d413c,0x647044,0xd3ff7e,0x8da683,0x16293a],
 dish:['Kutup gecesi',0x292b51,0x655898,0xa288ff,0x605895,0x120f34],
 citadel:['Kızıl şehir',0x282332,0x54323b,0xff3154,0xa83b4b,0x170f21],
 ash:['Kül Ovası',0x51443f,0xa9714d,0xffc186,0xf8b38c,0x4d5c86]
};
export function region(x,z){
 let min=Infinity,site;
 for(const s of sectors){
   const d=(x-s.x)**2+(z-s.z)**2;
   if(d<min){min=d;site=s;}
 }
 const blend=1-T.MathUtils.smoothstep(Math.sqrt(min),39,85);
 return {site,blend,palette:biomes[site.theme]};
}
export function settlements(part){
 const rand=seeded(728);
 const iron=0x252331,bone=0xd7c4a7,rust=0x98402d;
 for(const {x,z,sector,a,j} of anchors){
   const y=height(x,z),type=sector.theme,c=biomes[type][3],h=13+rand()*16;
   // Local X runs tangentially along the rim, local Z points outwards.
   const draw=(k,col,u,v,w,dx,dy,dz,pitch=0,roll=0)=>part(k,col,x-Math.sin(a)*u+Math.cos(a)*w,y+v,z+Math.cos(a)*u+Math.sin(a)*w,dx,dy,dz,pitch,Math.PI/2-a,roll);
   const b=(...p)=>draw(0,...p),lit=(...p)=>draw(4,...p),cyl=(...p)=>draw(2,...p);
   if(type==='prism'){
     for(let i=-2;i<=2;i++){
       const size=(1-Math.abs(i)*.28)*h;
       draw(6,0x146572,i*1.56,size*.38,0,5,size*1.43,4.5,0,-i*.28);
       draw(6,c,i*1.56,size*.42,-.43,2.65,size*1.33,3.4,0,-i*.28);
       draw(6,0x328099,i*1.56,size*.42,-.87,2.56,size*1.28,3.02,0,-i*.28);
     }
   }else if(type==='yard'){
     b(iron,0,h*.4,0,3.3,h,3.3);b(rust,0,h*.83,0,4.7,3,4);
     for(let k=0;k<6;k++)lit(c,0,k*2,-1.73,2.6,.13,.08);
     b(rust,0,h*.96,-3,2,1.2,21,-.16);
     b(iron,0,h*1.11,-1,.37,.38,13,.44);
     b(iron,0,h*.86,-12,.13,7,.13);
     b(0x56614f,0,h*.86-4,-12,5.2,2.1,2.7);
     for(let i=-2;i<=2;i++)b(iron,i,h*.86-4,-13.38,.09,2.14,.12);
   }else if(type==='bones'){
     for(let i=0;i<4;i++){
       const beta=(i+.5)*.38;
       b(i===3?0x99c3d9:bone,0,17*Math.sin(beta)-1,-16*(1-Math.cos(beta)),3-i*.4,6.92,3.8-i*.65,-beta);
       lit(c,0,17*Math.sin(beta)-1,-16*(1-Math.cos(beta))-1.87+i*.32,.31,6.94,.1,-beta);
     }
     for(const side of [-1,1])draw(6,0x99c4d6,side*2,2,0,3,10,3,0,.31*side);
   }else if(type==='forge'){
     for(let k=0;k<7;k++){
       const w=7.8-k*.68,step=h/8;
       cyl(k%2?iron:0x443038,0,step*k,0,w,step*1.24,w);
       cyl(c,0,step*(k+.5),0,w+.13,.24,w+.13);
     }
     for(const side of [-1,1])b(rust,side*2.7,h*.33,0,1,h*.92,2.5,0,.14*side);
     draw(6,c,0,h*.83,0,2.7,6,2.7);
   }else if(type==='dish'){
     cyl(iron,0,6,0,2,16,2);
     for(let k=0;k<24;k++){
       const t=k*tau/24;
       b(k%3?bone:iron,Math.cos(t)*7,16+Math.sin(t)*7,0,1,1.91,2.5,0,t);
       lit(c,Math.cos(t)*6.35,16+Math.sin(t)*6.35,-1.4,.22,1.72,.17,0,t);
     }
     draw(6,c,0,16,0,3,8,3);
   }else{
     b(iron,0,h*.78,0,7,h*1.76,6);
     for(const side of [-1,1]){
       b(0x56303a,side*3,h*.7,0,1.7,h*1.6,8);
       lit(c,side*2.24,h*.75,-4.06,.23,h*1.33,.2);
     }
     for(let k=0;k<16;k++)lit(k%3?c:bone,0,2+k*h*.09,-3.12,3.68,.28,.16);
     draw(6,0x481f29,0,h*1.71,0,7,11,7);
   }
 }
 for(const site of sectors){
   const {x,z,theme}=site,c=biomes[theme][3];
   for(let i=0;i<64;i++){
     const a=i*tau/64,u=x+Math.cos(a)*15,v=z+Math.sin(a)*15;
     part(4,c,u,height(u,v)+.081,v,i%4?.13:.59,.085,1.19,0,-a);
   }
   for(let i=0;i<110;i++){
     const a=rand()*tau,r=28+rand()*47,u=x+Math.cos(a)*r,v=z+Math.sin(a)*r;
     if(Math.abs(u)>260||v> -45||v< -440||roadDistance(u,v)<4)continue;
     const h=height(u,v),q=rand();
     if(theme==='yard'||theme==='prism'){
       const wood=theme==='yard',l=1+q*6;
       part(wood?2:6,wood?0x443234:0x207787,u,h+.37*l,v,.75,l,.82,.23,a,.1);
       for(let j=0;j<3;j++)part(wood?1:6,wood?0x718139:c,u+j*.31,h+l*(wood?.71:.39),v+j*.29,wood?2.3:.25,l*(wood?.26:.95),wood?2:.35,.34*j,a,.48);
     }else if(theme==='bones'||theme==='dish'){
       part(6,0xaddbe9,u,h+.9,v,1.46,1.72+q*4,1.58,.28,a,.07);
     }else{
       part(1,iron,u,h+.65,v,2.2,2+q*2,2.38,0,a,.15);
       part(4,c,u,h+.14,v,3.2,.25,.47,0,a);
     }
   }
 }
}
export function weather(g){
 const geo=new T.BufferGeometry(),rand=seeded(781),data=new Float32Array(720*3);
 for(let i=0;i<data.length;i++)data[i]=rand();
 geo.setAttribute('position',new T.BufferAttribute(data,3));
 const u={time:{value:0},speed:{value:0},hue:{value:new T.Color()},amount:{value:0}};
 const mat=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
   vertexShader:`uniform float time,speed;varying float fade;
   void main(){
     vec3 p=fract(position+time*vec3(.04,speed*(.7+.4*position.x),.018))-.5;
     fade=1.-smoothstep(.29,.5,length(p));
     vec4 eye=modelViewMatrix*vec4(p*vec3(35.,18.,35.),1.);
     gl_Position=projectionMatrix*eye;
     gl_PointSize=clamp(43./max(1.,-eye.z),1.,6.);
   }`,
   fragmentShader:`uniform vec3 hue;uniform float amount;varying float fade;
   void main(){gl_FragColor=vec4(hue,fade*amount*(1.-smoothstep(.05,.5,length(gl_PointCoord-.5))));}`
 });
 const flakes=new T.Points(geo,mat);flakes.frustumCulled=false;g.add(flakes);
 return (s,blend,theme)=>{
   flakes.position.set(s.x,height(s.x,s.z)+s.height+2,s.z);
   u.time.value=s.time;u.speed.value=theme==='forge'||theme==='citadel'?.27:theme==='bones'?-.18:-.055;
   u.amount.value=blend*.86;u.hue.value.setHex(biomes[theme][3]);flakes.visible=blend>.05;
 };
}
