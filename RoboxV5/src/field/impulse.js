import * as T from 'three';
import {isWar} from './upgrades.js';
import {style,fistThreshold} from './combos.js';
import {progress} from './moves.js';

const blue=0x65e4ff,red=0xff300a,smooth=T.MathUtils.smoothstep;
const additive={transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,side:T.DoubleSide};
const shell=new T.RingGeometry(.56,1,72,1);
const ball=new T.SphereGeometry(1,20,14);
function pulse(root){
 const mat=new T.ShaderMaterial({...additive,uniforms:{ink:{value:new T.Color()},alpha:{value:0}},
 vertexShader:`varying vec2 v;
 void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 v;uniform vec3 ink;uniform float alpha;
 void main(){
   float r=length(v),a=atan(v.y,v.x);
   float d=abs(r-.92+.009*sin(13.*a)+.004*sin(29.*a));
   float edge=exp(-d*121.);
   float fog=exp(-d*13.)*(.76+.24*cos(a*34.+38.*r));
   float ripple=exp(-abs(r-.74+.036*sin(7.*a))*80.);
   gl_FragColor=vec4(ink*(fog*1.35+ripple*.46)+vec3(edge),alpha);
 }`});
 mat.forceSinglePass=true;
 const o=new T.Mesh(shell,mat);root.add(o);
 return (x,y,z,r,c,a,flat=false)=>{
   o.visible=a>.004;if(!o.visible)return;
   o.position.set(x,y,z);o.scale.setScalar(r);o.rotation.x=flat?-Math.PI/2:0;
   mat.uniforms.ink.value.setHex(c);mat.uniforms.alpha.value=a;
 };
}
function packet(scene){
 const root=new T.Group();scene.add(root);root.visible=false;
 const rings=Array.from({length:9},()=>pulse(root));
 const core=new T.Mesh(ball,new T.MeshBasicMaterial({...additive,color:0xff7840}));
 root.add(core);
 return {root,rings,core};
}
export class Impulse{
 constructor(scene){
   this.pool=Array.from({length:4},()=>packet(scene));this.index=0;
   this.glove=new T.Mesh(ball,new T.MeshBasicMaterial({...additive}));
   this.glove.visible=false;scene.add(this.glove);
   this.coils=[pulse(this.glove),pulse(this.glove)];
   this.bits=new T.InstancedMesh(new T.DodecahedronGeometry(.5),new T.MeshStandardMaterial({color:0x564946,roughness:.87}),80);
   this.bits.frustumCulled=false;this.bits.count=0;scene.add(this.bits);
   this.dummy=new T.Object3D();
 }
 reset(){for(const o of this.pool)o.root.visible=false;this.glove.visible=false;this.bits.count=0;}
 start(s,kind,energy){
   const o=this.pool[this.index++%this.pool.length],big=kind==='detonate',dash=kind==='dash';
   o.root.visible=true;o.root.position.set(s.x,energy.floor(s.x,s.z)+s.height+1.05,s.z);
   o.root.rotation.y=s.yaw;
   Object.assign(o,{at:s.time,kind,yaw:s.yaw,height:s.height,tint:isWar(s)?red:blue});
   energy.flash.position.copy(o.root.position);
   energy.flash.color.setHex(o.tint);
   energy.flash.intensity=big?42:dash?6:14;
   energy.kick=big?.23:dash?.043:.083;
   energy.spray(o.root.position,big?98:dash?23:39,big?13:5,big);
 }
 update(s,view,dt){
   const {energy,floor}=view;
   const strength=energy.reduced?.42:1;
   const p=progress(s),charge=(s.fistCharge||0)/fistThreshold;
   const load=style(s)?.fist?Math.sin(p*Math.PI):0;
   const g=this.glove;
   g.visible=charge+load>.01;
   if(g.visible){
     view.bot.bones['Hand.L'].obj.getWorldPosition(g.position);
     const c=isWar(s)?red:charge?blue:0xffae4a;
     g.material.color.setHex(c);
     g.rotation.y=s.yaw;
     g.scale.setScalar(.16+.18*charge+.12*load);
     g.material.opacity=(.28+.57*charge+.42*load)*strength;
     this.coils.forEach((ring,i)=>{
       const q=(s.time*2+i*.5)%1;
       ring(0,0,.34-q,1+(1-q)*2,c,(.63*charge+.35*load)*strength*q);
     });
     if(dt&&charge>.4)energy.spray(g.position,2,1.65);
   }
   let count=0;
   for(const o of this.pool){
     const {root,core,kind,rings,tint,yaw,height}=o;
     if(!root.visible)continue;
     const t=s.time-o.at,big=kind==='detonate',dash=kind==='dash',life=dash?.39:big?1.53:.73;
     if(t>=life||t<0){root.visible=false;continue;}
     const q=t/life,fade=(1-q)**1.45*strength;
     const radius=big?7.5:dash?1.7:2.2;
     const front=big?Math.min(650,t*520):dash?0:Math.min(10,t*32);
     const distance=big?Math.min(31,front):front;
     const sn=Math.sin(yaw),cs=Math.cos(yaw);
     const base=root.position;
     const level=d=>floor(base.x+sn*d,base.z+cs*d)+height+1.05-base.y;
     core.visible=big||(!dash&&q<.62);
     core.position.set(0,0,distance*.51+.56);
     core.scale.set(radius*.59,radius*.59,.8+distance*.49);
     core.material.color.setHex(big?0xff2705:0x98efff);
     core.material.opacity=fade*(big?.46:.19);
     rings[0](0,-.97,0,(big?24:dash?2.9:3.85)*Math.sqrt(q),tint,fade,true);
     for(let j=1;j<9;j++){
       const k=(j-1)/8,u=Math.min(1,q*(big?4:2.5));
       const d=dash?-k*.72:big&&j>=4?distance*(1-k*.89):front*(1-k*.89);
       const r=radius*(dash?.36+q*1.18-k*.31:big?.67+.44*u+.11*Math.sin(j*7+t*15):.41+.62*u-.29*k);
       const alpha=dash?(j<=3?.83:0):j===1?1:.39+.14*Math.sin(j*31+t*15);
       rings[j](0,dash?0:level(d),d,r,j===1?0xfff7ed:tint,fade*alpha);
     }
     if(dash||height>3||energy.reduced)continue;
     for(let j=0;j<(big?59:17)&&count<80;j++){
       const u=(j*.618)%1,along=1+u*(big?42:8);
       const age=t-along/(big?520:32);
       if(age<0)continue;
       const k=age/(big?1.24:.63);
       if(k>=1)continue;
       const side=(j%2?1:-1)*radius*(.37+Math.abs(Math.sin(j*2))*.47+k*.9);
       const x=base.x+along*sn+side*cs,z=base.z+along*cs-side*sn;
       const b=this.dummy;
       b.position.set(x,floor(x,z)+(big?7:1.3)*4*k*(1-k)*(.25+.75*Math.abs(Math.cos(5*j))),z);
       b.scale.setScalar((big?1.75:.36)*(1-k)*(.2+.8*u));
       b.rotation.set(j+k*8,j*6,k*11);b.updateMatrix();
       this.bits.setMatrixAt(count++,b.matrix);
     }
   }
   this.bits.count=count;if(count)this.bits.instanceMatrix.needsUpdate=true;
 }
}
