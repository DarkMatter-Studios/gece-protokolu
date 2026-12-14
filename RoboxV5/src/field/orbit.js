// Keep the azimuth used for movement and aiming equal to the projection
// of the lens direction. The signed up vector makes pole crossings continuous.
import {fieldKit,isWar} from './upgrades.js';
import {pressure} from './pressure.js';
const base=.36;
const inverted=pitch=>Math.cos(pitch+base)<0;
export function rotateOrbit(s,dx,dy){
 const old=s.pitch||0;
 s.pitch=(old+dy)%(2*Math.PI);
 s.cam=(s.cam-dx+(inverted(old)!==inverted(s.pitch)?Math.PI:0))%(2*Math.PI);
}
export function follow(s,cam,p,look,floor,wild,reduced){
 const a=s.ultimate,age=a?a.t-.58:-1;
 const wide=a?Math.sin(Math.PI*a.t/1.96)**2:0;
 const impact=age>=0&&!reduced?.56*Math.exp(-age*6)+pressure(a.kind,age):0;
 const pitch=base+(s.pitch||0),cos=Math.cos(pitch),sin=Math.sin(pitch);
 const x=Math.sin(s.cam),z=Math.cos(s.cam),side=cos<0?-1:1;
 const charge=Math.min(1,s.charge/(isWar(s)||!fieldKit(s)?.78:2.2));
 const distance=6.24+Math.max(0,1-cam.aspect)*1.55+wide*4.35-charge*.84;
 // Orbit the robot's chest, even in a dive. Do not rotate towards enemies.
 look.y+=.23+.21*Math.abs(cos);
 p.set(x*Math.abs(cos),sin,z*Math.abs(cos)).multiplyScalar(distance).add(look);
 if((p.z-6)*(s.z-6)<0){
   const t=(6-s.z)/(p.z-s.z);
   if(Math.abs(s.x+(p.x-s.x)*t)>1.92||!s.opened)p.lerp(look,1-Math.max(.14,t-.05));
 }
 const bound=(axis,limit,positive)=>{
   const from=look[axis],to=p[axis];
   if(positive?to>limit&&from<limit:to<limit&&from>limit)p.lerp(look,1-(limit-from)/(to-from));
 };
 if(!wild){
   const half=s.z>6?5.05:s.z>-8?9.04:13.94;
   bound('x',half,true);bound('x',-half,false);bound('z',-40.3,false);
 }else if(s.z< -41&&Math.abs(p.x)>1.6)bound('z',-41.8,true);
 if(Math.abs(s.x)>2.1||!s.camp){
   if(s.z< -26.9)bound('z',-27.25,true);
   else bound('z',-26.4,false);
 }
 // Shorten the boom at solid ground, never clamp the player's input angle.
 const minY=floor(p.x,p.z)+.17;
 if(p.y<minY){
   p.y=minY;
   if(Math.abs(cos)<.32&&sin<0&&s.height<1.5)look.y+=.26*(1-Math.abs(cos)/.32);
 }
 const up=cam.up.set(-x*sin*side,cos,-z*sin*side);
 if(Math.abs(cos)<.0001)up.y=0;
 if(impact>0){
   const kick=.093*impact*Math.sin(age*92);
   p.x+=z*kick;p.z-=x*kick;p.y+=kick*.68;
 }
 cam.fov+=impact*5.8+wide*2.8-charge*2.5;
}
