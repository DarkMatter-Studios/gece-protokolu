import * as T from 'three';
import {style} from './combos.js';
import {isWar} from './upgrades.js';

// Polar strips are independent of frame rate. Even when the renderer skips
// over contact, the bright leading edge and its afterimage remain visible.
function arc(scene){
 const geo=new T.PlaneGeometry(1,1,80,8);
 const uniforms={tint:{value:new T.Color()},pose:{value:new T.Vector4()},fade:{value:1}};
 const mat=new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
   blending:T.AdditiveBlending,toneMapped:false,
   vertexShader:`
     uniform vec4 pose;
     varying vec2 v;
     void main(){
       v=uv;
       float angle=(uv.x-.5)*pose.y;
       float r=pose.x*(.66+.34*uv.y);
       vec3 p=r*vec3(sin(angle)*cos(pose.z),sin(angle)*sin(pose.z),cos(angle));
       // Roll the edge across the trail so even a head-on cut catches light.
       vec3 normal=vec3(-sin(pose.z),cos(pose.z),0.);
       p+=normal*pose.x*(.065*sin(uv.y*3.141593)+.025*sin(angle*3.));
       gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
     }`,
   fragmentShader:`
     varying vec2 v;
     uniform vec4 pose;
     uniform vec3 tint;
     uniform float fade;
     void main(){
       float lag=pose.w-v.x;
       float mask=smoothstep(-.035,.03,lag)*(1.-smoothstep(.06,.84,lag));
       float d=1.-v.y;
       float flare=exp(-abs(d-.103)*87.);
       float wake=exp(-d*5.)*(.57+.43*cos(45.*d+v.x*7.));
       float filaments=exp(-abs(d-.28-.077*sin(v.x*13.))*100.);
       float tip=exp(-abs(lag-.027)*18.);
       vec3 rgb=vec3(.94,.98,1.)*(flare*1.48+tip*.43)+tint*(1.52*wake+filaments*.53+.6*tip);
       gl_FragColor=vec4(rgb,fade*mask*smoothstep(.0,.04,d));
     }`
 });
 mat.forceSinglePass=true;
 const m=new T.Mesh(geo,mat);m.visible=false;m.frustumCulled=false;m.renderOrder=3;
 scene.add(m);
 return m;
}
export class Sweep{
 constructor(scene,reduced){
   this.arcs=Array.from({length:4},()=>arc(scene));
   this.index=0;this.strength=reduced?.46:1;
   this.point=new T.Vector3();
 }
 clear(){for(const m of this.arcs)m.visible=false;}
 start(s){
   const blade=style(s);
   const n=blade.round||blade.finisher?2:1;
   for(let j=0;j<n;j++){
     const m=this.arcs[this.index++%this.arcs.length];
     m.visible=true;
     m.userData={blade,at:s.time,delay:.062*j,yaw:s.yaw,echo:j};
     m.material.uniforms.tint.value.setHex(isWar(s)?0xff210d:blade.color);
   }
 }
 contact(s,energy){
   const b=style(s),fin=b.finisher;
   const x=s.x+Math.sin(s.yaw)*1.7,z=s.z+Math.cos(s.yaw)*1.7;
   this.point.set(x,energy.floor(x,z)+s.height+(fin?.16:1),z);
   energy.spray(this.point,fin?44:b.round?27:13,fin?6:3.6,fin);
   if(fin){
     energy.flash.position.copy(this.point);energy.flash.color.setHex(0xff7929);
     energy.flash.intensity=14*this.strength;
     energy.kick=.136;
   }
 }
 update(s,floor){
   for(const m of this.arcs){
     if(!m.visible)continue;
     const {blade:b,at,delay,yaw,echo}=m.userData;
     const p=(s.time-at-delay)/b.time;
     if(p>=1.19||p<-.34){m.visible=false;continue;}
     const q=T.MathUtils.smoothstep(p,b.at-.33,b.at+.42);
     const tilt=b.tilt+(echo?(b.round?-.27:-.18):0);
     const arc=(b.round?6.28:b.finisher?2.44:2.96)*(b.reverse||b.finisher?-1:1);
     const radius=(b.reach+(s.lunge?1.35:0))*(.72+.31*q-.11*echo);
     m.position.set(s.x,floor(s.x,s.z)+s.height+.94+echo*.16,s.z);
     m.rotation.y=yaw;
     m.material.uniforms.pose.value.set(radius,arc,tilt,q*1.63);
     m.material.uniforms.fade.value=this.strength*(echo?.62:1)*(1-T.MathUtils.smoothstep(p,.73,1.18));
   }
 }
}
