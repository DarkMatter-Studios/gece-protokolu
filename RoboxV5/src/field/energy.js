import * as T from 'three';
import {style} from './combos.js';
import {Sweep} from './sweep.js';
import {ribbon} from '../scene/discharge.js';
import {group,ring,ice} from './works.js';
import {isWar} from './upgrades.js';
import {progress} from './state.js';

const V=T.Vector3, smooth=T.MathUtils.smoothstep, up=new V(0,1,0);
const cyan=new T.Color(0x75dfff),fire=new T.Color(0xff7529),white=new T.Color(0xf8fdff);
const additive={transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false};
const rand=i=>{const a=Math.sin(i*179.3+88.77)*41427;return a-Math.floor(a);};

// Connect the actual tip and guard positions recorded over the last 145 ms.
function wake(scene){
 const geo=new T.BufferGeometry(),n=16,trail=[];
 const pos=new T.BufferAttribute(new Float32Array(n*6),3),uv=new T.BufferAttribute(new Float32Array(n*4),2),index=[];
 for(let i=0;i<n-1;i++)index.push(2*i,2*i+1,2*i+2,2*i+1,2*i+3,2*i+2);
 geo.setAttribute('position',pos);geo.setAttribute('uv',uv);geo.setIndex(index);
 const mesh=new T.Mesh(geo,new T.ShaderMaterial({...additive,side:T.DoubleSide,
   vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 v;
    void main(){
      float edge=exp(-abs(v.y-.96)*54.);
      float mid=.22+pow(v.y,3.)*.65+.12*sin(v.y*35.);
      gl_FragColor=vec4(vec3(.12,.58,1.)*mid+vec3(.93,1.,1.)*edge, v.x*v.x*smoothstep(.0,.42,v.y));
    }`
 }));
 mesh.frustumCulled=false;mesh.renderOrder=3;scene.add(mesh);
 return (s,base,tip)=>{
   mesh.visible=false;
   if(!s||!s.slash){trail.length=0;return;}
   const p=progress(s);
   if(p>=.18&&p<=.81&&trail.at(-1)?.time!==s.time)trail.push({a:base.clone(),b:tip.clone(),time:s.time});
   while(trail.length>n||s.time-trail[0]?.time>.145)trail.shift();
   if(trail.length<2)return;
   for(let i=0;i<trail.length;i++){
     const {a,b,time}=trail[i],q=1-(s.time-time)/.145;
     pos.setXYZ(2*i,a.x,a.y,a.z);pos.setXYZ(2*i+1,b.x,b.y,b.z);
     uv.setXY(i*2,q,0);uv.setXY(i*2+1,q,1);
   }
   geo.setDrawRange(0,6*(trail.length-1));pos.needsUpdate=uv.needsUpdate=true;mesh.visible=true;
 };
}

export class Energy {
 constructor(scene){
   this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
   this.sweep=new Sweep(scene,this.reduced);this.trail=wake(scene);this.scarlet=new T.Color(0xff1008);
   this.scene=scene;this.crests=[];
   this.arcs=group(scene);
   this.rays=Array.from({length:12},(_,i)=>ribbon(this.arcs,i<4?32:16));
   const count=this.reduced?58:208;
   this.streaks=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(additive),count);
   this.streaks.instanceMatrix.setUsage(T.DynamicDrawUsage);this.streaks.frustumCulled=false;
   scene.add(this.streaks);
   this.outline=ring(scene,ice,0,.048,0,1,.025);
   Object.assign(this.outline.material,additive);
   this.flash=new T.PointLight(ice,0,4);
   scene.add(this.flash);
   const cv=document.createElement('canvas');cv.width=cv.height=128;
   const ctx=cv.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64);
   for(const [at,alpha] of [[0,1],[.09,.8],[.28,.26],[.65,.055],[1,0]])grad.addColorStop(at,'rgba(255,255,255,'+alpha+')');
   ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
   const map=new T.CanvasTexture(cv);
   this.flares=Array.from({length:5},()=>{
     const o=new T.Sprite(new T.SpriteMaterial({...additive,map,color:ice}));
     scene.add(o);return o;
   });
   this.pool=Array.from({length:count},()=>({pos:new V(),v:new V(),color:new T.Color(),life:0}));
   this.dummy=new T.Object3D();this.tint=new T.Color();this.direction=new V();
   this.reset();
 }
 reset(){
   this.pool.forEach(p=>p.life=0);this.head=0;this.trail(null);this.sweep.clear();
   this.flash.intensity=0;this.lastWave=-1;this.kick=0;
 }
 spray(origin,count,power,warm=false){
   if(this.reduced)count=Math.ceil(count/4);
   for(let i=0;i<count;i++){
     const p=this.pool[this.head++%this.pool.length];
     const a=rand(this.head)*Math.PI*2,v=power*(.3+rand(this.head+3)*.7);
     p.pos.copy(origin);p.v.set(v*Math.cos(a),v*(rand(this.head+7)*1.8-.45),v*Math.sin(a));
     p.color.copy(warm?fire:this.war?this.scarlet:cyan).lerp(white,rand(this.head+4)*.64);
     p.life=p.max=.21+.6*rand(this.head+8);p.width=.008+.013*rand(this.head+2);
   }
 }
 impact(x,z,broken){
   this.flash.position.set(x,.96+this.floor(x,z),z);this.flash.color.setHex(0xff9040);
   this.flash.intensity=broken?12:6;this.kick=broken?.13:.073;
   this.spray(this.flash.position,broken?66:32,broken?5.5:4.2,true);
 }
 particles(dt){
   let n=0;
   const o=this.dummy;
   for(const p of this.pool){
     if(p.life<=0)continue;
     p.life-=dt;
     if(p.life<=0)continue;
     p.v.y-=dt*9.2;p.pos.addScaledVector(p.v,dt);
     const y=this.floor(p.pos.x,p.pos.z)+.035;
     if(p.pos.y<y){p.pos.y=y;p.v.y*=-.41;p.v.multiplyScalar(.68);}
     const q=p.life/p.max;
     o.position.copy(p.pos);o.scale.set(p.width*q,.015+p.v.length()*.039*q,p.width*q);
     o.quaternion.setFromUnitVectors(up,this.direction.copy(p.v).normalize());o.updateMatrix();
     this.streaks.setMatrixAt(n,o.matrix);
     this.streaks.setColorAt(n++,this.tint.copy(p.color).multiplyScalar(q*1.8));
   }
   this.streaks.count=n;
   if(n){this.streaks.instanceMatrix.needsUpdate=true;this.streaks.instanceColor.needsUpdate=true;}
 }
 update(s,cam,dt,hand,end,core,spine,ignition){
   const t=s.time,u=s.age,flash=s.phase==='ignite';
   const power=flash&&u>=2.3&&u<5.6;
   const strike=s.slash&&progress(s)>.27&&progress(s)<.73;
   const dash=s.dash>0||s.charge>.46;
   const war=isWar(s);
   if(war!==this.war){
     this.war=war;
     for(const bolt of this.arcs.children)bolt.material.uniforms.tint.value.set(war?1.7:.19,war?.014:.41,war?.006:1);
     for(const flare of this.flares)flare.material.color.setHex(war?0xff2614:ice);
     if(war){this.spray(spine,48,4.6);this.spray(core,26,3.6);}
   }
   const active=power||strike||dash||war;
   const idle=s.active;
   this.arcs.visible=!!(active||idle);
   this.arcs.children.forEach(o=>o.visible=false);
   this.trail(style(s)?.fist?null:s,hand,end);
   this.sweep.update(s,this.floor);
   this.flash.intensity*=Math.exp(-dt*16);
   this.kick=Math.max(0,this.kick-dt);
   if(this.kick&&!this.reduced)cam.position.x+=this.kick*.38*Math.sin(t*249);
   this.outline.visible=flash&&u>=2.26&&u<3.31;
   if(this.outline.visible){
     const q=smooth(u,2.26,3.31);
     this.outline.position.set(s.x,.053,s.z);this.outline.scale.setScalar(.22+q*4.45);
     this.outline.material.opacity=(1-q)*.82;
   }
   const flare=(i,pt,width,intensity)=>{
     const o=this.flares[i];o.visible=intensity>.01;
     o.position.copy(pt);o.scale.setScalar(width);o.material.opacity=intensity*(this.reduced?.54:1);
   };
   flare(0,end,active?1.02:.54,active?.94:ignition*.58);
   flare(1,hand,.7,active?.72:ignition*.24);
   flare(2,spine,war?1.55:.67,ignition*(active?.85:.5));
   flare(3,core,1.42,war?.87:power?.65:0);
   flare(4,this.flash.position,1.96,this.flash.intensity*.095);
   this.flares[4].material.color.copy(this.flash.color);
   if(this.arcs.visible){
     const tick=Math.floor(t*8),strength=(this.reduced?.29:1)*(active?1:.56+.26*Math.sin(6*t));
     const count=power||war||s.charge>.76?4:3;
     for(let j=0;j<count;j++){
       const a=j*2.1+tick*.5;
       const r=war?1.75+rand(tick+j)*1.24:power?1.9+rand(tick+j)*1.5:1.1;
       const start=j===0?hand:j===1?spine:!active?core:end;
       const target=j===0?end:war?new V(s.x+Math.cos(a)*r,this.floor(s.x+Math.cos(a)*r,s.z+Math.sin(a)*r)+.08+(j===2?2.35:0)+s.height,s.z+Math.sin(a)*r):power&&j===1?hand:!active&&j===1?hand:!active&&t%2.37>.49?spine.clone().add(new V(.83*Math.sin(a),.36+.16*Math.cos(a),.82*Math.cos(a))):new V(s.x+Math.cos(a)*r,this.floor(s.x,s.z)+s.height+.035,s.z+Math.sin(a)*r);
       const width=war?.18:power?.153:active?.106:.073;
       this.arcs.children[j].visible=true;
       const line=this.rays[j](start,target,cam,width,j===0?.41:r*.51,strength,5+j,t);
       for(let k=0;k<2;k++){
         const ix=4+j*2+k;
         this.arcs.children[ix].visible=true;
         const fork=line[9+7*k];
         const branch=fork.clone().add(new V(.59*Math.cos(a+k),-.32,.54*Math.sin(a+k)));
         this.rays[ix](fork,branch,cam,width*.57,.32,strength*.95,32+ix,t,true);
       }
       if(j&&this.lastWave!==tick&&active)this.spray(target,6,2.3);
     }
     if(this.lastWave!==tick){
       this.spray(end,power?11:active?4:1,power?3.1:1.6);
       this.spray(spine,active?4:1,1.9);
       this.lastWave=tick;
     }
   }
   while(this.crests.length<s.bolas.length){
     const g=group(this.scene);
     for(let j=0;j<4;j++){
       const r=1.83-.078*j;
       const m=new T.Mesh(new T.RingGeometry(r-(j?.142:.061),r,36,1,.23,Math.PI-.46),
         new T.MeshBasicMaterial({...additive,side:T.DoubleSide,color:j?0x32bfff:0xf7ffff,opacity:1/(j+1)}));
       m.rotation.x=Math.PI/2;m.position.z=-1;g.add(m);
     }
     this.crests.push(g);
   }
   this.crests.forEach((g,i)=>{
     const w=s.bolas[i];g.visible=!!w;if(!w)return;
     if(g.userData.war!==war){
       g.userData.war=war;
       g.children.forEach((m,j)=>m.material.color.setHex(j?(war?0xff1c08:0x32bfff):0xf7ffff));
     }
     g.position.set(w.x,1+(w.height||0)+this.floor(w.x,w.z),w.z);g.rotation.set(0,w.angle,w.heavy?-.22:.13,'YXZ');
     g.scale.setScalar((w.heavy?1.45:.94)*smooth(w.life,0,.13));
     if(dt>0)this.spray(g.position,2,3.6);
   });
   if(s.dash&&dt>0)this.spray(core,4,2.75);
   this.particles(dt);
 }
}
