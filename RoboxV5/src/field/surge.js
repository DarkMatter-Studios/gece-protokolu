import * as T from 'three';
import {group,mesh,tube,ice,iron,red} from './works.js';
import {seeded} from './land.js';
import {pressure} from './pressure.js';
import {Plasma} from './plasma.js';
import {isWar} from './upgrades.js';
import {ribbon} from '../scene/discharge.js';
const PI=Math.PI,V=T.Vector3,smooth=T.MathUtils.smoothstep;
const additive={blending:T.AdditiveBlending,transparent:true,side:T.DoubleSide,depthWrite:false,toneMapped:false};
const glow=(g,geo,color,...pos)=>mesh(g,geo,new T.MeshBasicMaterial({color,...additive}),...pos);
function stageCamera(stage,cam,local){
 stage.worldToLocal(local.position.copy(cam.position));
}
export class Surge{
 constructor(view){
   const scene=view.scene;
   this.flames=[];
   for(const side of [-1,1]){
     const engine=group(view.armor.back,side*.536,.015,-.11);
     engine.rotation.z=side*-.16;
     tube(engine,iron,0,0,0,.137,.62);
     tube(engine,red,0,.166,0,.157,.16);
     tube(engine,ice,0,-.196,0,.141,.074,true);
     const burner=group(engine,0,-.288,0);
     for(let i=0;i<3;i++){
       const m=glow(burner,new T.CylinderGeometry(.133+i*.038,0,1+i*.21,7),[0xffffff,0x26dfff,0x355dff][i],0,-.5-i*.105,0);
       m.material.opacity=1/(1+i);
     }
     this.flames.push(burner);
   }
   this.bright=new T.PointLight(0x75cfff,0,18);scene.add(this.bright);
   this.heal=group(scene);
   for(let i=0;i<3;i++)glow(this.heal,new T.TorusGeometry(.79,.028,6,40),0x4cffac,0,0,0).rotation.x=PI/2;
   const stage=this.stage=group(scene);
   this.bolts=Array.from({length:9},()=>ribbon(stage,32));
   this.plasma=new Plasma(view,stage);
   this.localCamera={position:new V()};this.from=new V();this.to=new V();
   this.lightning=stage.children.slice(0,this.bolts.length);
   this.shards=new T.InstancedMesh(new T.DodecahedronGeometry(.5),new T.MeshStandardMaterial({color:0x593535,flatShading:true}),136);
   this.shards.frustumCulled=false;stage.add(this.shards);
   this.dummy=new T.Object3D();
   const rand=seeded(345);
   this.rock=Array.from({length:136},()=>({angle:rand()*6.28,r:rand(),speed:rand(),size:.32+rand()*.89}));
   const lines=[];
   for(let i=0;i<30;i++){
     const a=i*PI/15;
     let x=0,z=0;
     for(let j=1;j<17;j++){
       const d=j*1.84,r=a+(rand()-.5)*.22;
       const u=d*Math.cos(r),v=d*Math.sin(r);
       lines.push(x,0,z,u,0,v);
       if(j%3===0)lines.push(u,0,v,u+2.1*Math.sin(a),0,v-2.1*Math.cos(a));
       x=u;z=v;
     }
   }
   this.cracks=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(lines,3)),new T.LineBasicMaterial({color:0xffb56d,...additive}));
   stage.add(this.cracks);

   this.stage.visible=false;
 }
 update(s,view,dt,cam,hand,tip){
   const lifted=s.height+view.floor(s.x,s.z),time=s.time,flight=s.jet;

   this.flames.forEach((o,i)=>{
     o.visible=flight;
     if(!o.visible)return;
     o.scale.y=1.76+Math.sin(time*46+i)*.29;
     if(dt>0)view.energy.spray(o.localToWorld(new V(0,-.82,0)),3,1.67);
   });
   this.heal.visible=s.medic>0;this.heal.position.set(s.x,lifted,s.z);
   this.heal.children.forEach((m,i)=>{
     const p=(1.12-s.medic)*1.4-i*.24;
     m.visible=p>=0&&p<1;m.position.y=p*1.72;m.material.opacity=1-p;
   });
   this.plasma.update(s,view,hand,tip,lifted);
   const a=s.ultimate;
   this.stage.visible=!!a;
   this.bright.position.set(s.x,lifted+1,s.z);
   this.bright.intensity=(flight?2.3:0)+s.charge*3.31;
   this.bright.color.setHex(isWar(s)?0xff2a10:s.charge>1.25?0xffba49:ice);
   if(!a)return;
   const q=a.t-.58,t=Math.max(0,q),on=q>=0,quake=a.kind==='quake';
   const r=1+smooth(t,0,.97)*33,fade=1-smooth(t,.24,1.31);
   const flash=on?fade:.35+a.t;
   const horizontal=a.kind==='horizon';
   const tint=horizontal?0xff170c:quake?0x56c9ff:0xff9f32;
   this.stage.position.set(a.x,view.floor(a.x,a.z),a.z);this.stage.rotation.y=a.yaw;
   const strength=view.energy.reduced?.4:1;
   this.bright.intensity=(flash*21+pressure(a.kind,q)*43)*strength;this.bright.color.setHex(tint);
   this.bright.position.set(a.x,this.stage.position.y+(a.height||0)+1.26,a.z);
   stageCamera(this.stage,cam,this.localCamera);
   this.cracks.visible=quake&&on;
   this.cracks.scale.setScalar(r/31);this.cracks.position.y=.2;this.cracks.material.opacity=fade;
   for(const [i,ray] of this.bolts.entries()){
     const theta=i*.698;
     const from=this.from.set(0,(on?1.1:1.8)+(a.height||0),0),to=this.to.set(Math.cos(theta)*r,.05,Math.sin(theta)*r);
     const tint=this.lightning[i].material.uniforms.tint.value;
     tint.copy(this.plasma.impact.hue.value);
     if(!on)to.set(Math.cos(theta)*2.65,6.5+(a.height||0),Math.sin(theta)*2.65);
     else if(horizontal){
       const theta=(i-4)*PI/8,dist=.2+smooth(t,0,1.02)*94;
       from.set(0,1.29+a.height,0);to.set(Math.sin(theta)*dist,1.29+a.height,Math.cos(theta)*dist);
     }else if(!quake){from.set(0,19+(a.height||0),i*4.1);to.set(0,.21,i*4.1);}
     ray(from,to,this.localCamera,.21,Math.min(5,r*.44),flash*strength,52+i,time);
   }
   this.shards.visible=on;
   if(!on)return;
   const obj=this.dummy;
   for(const [i,b] of this.rock.entries()){
     const d=(.09+.91*b.r)*r,phase=Math.max(0,(t-b.r*.33)*1.05);
     const h=Math.max(0,(b.speed*5+1)*Math.sin(Math.min(PI,phase*3.65)));
     obj.position.set(quake?Math.sin(b.angle)*d:(b.r-.5)*5,h,quake?Math.cos(b.angle)*d:b.speed*39);
     if(horizontal)obj.position.set(Math.sin(b.angle)*d,h*.6+1.29+a.height,Math.abs(Math.cos(b.angle))*d);
     obj.rotation.set(b.angle+phase*4,b.r*6,phase*5);
     obj.scale.setScalar(.67*b.size*fade*(phase>0?1:.01));obj.updateMatrix();this.shards.setMatrixAt(i,obj.matrix);
   }
   this.shards.instanceMatrix.needsUpdate=true;
 }
}
