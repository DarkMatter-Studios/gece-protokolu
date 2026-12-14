import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {group,mesh,ice} from './works.js';
import {reach} from '../scene/gait.js';
import {style} from './combos.js';
import {isWar,warTime,fieldKit} from './upgrades.js';
import {dashDuration} from './moves.js';
import {progress} from './state.js';

const V=T.Vector3, PI=Math.PI, smooth=T.MathUtils.smoothstep;
const steel=(color,metalness=.45)=>new T.MeshStandardMaterial({color,roughness:.32,metalness});

// Each group is hinged on the original rig. Merge the fixed trim per material.
function assemble(g){
 const bins=new Map();
 for(const m of [...g.children]){
   m.updateMatrix();
   const geom=m.geometry.index?m.geometry.toNonIndexed():m.geometry;
   if(!bins.has(m.material))bins.set(m.material,[]);
   bins.get(m.material).push(geom.applyMatrix4(m.matrix));
   g.remove(m);
 }
 for(const [mat,list] of bins){
   const m=new T.Mesh(mergeGeometries(list),mat);
   m.castShadow=!mat.isMeshBasicMaterial;g.add(m);
   for(const geom of list)geom.dispose();
 }
}
export class Mitril {
 constructor(b){
   this.b=b;
   const graphite=steel(0x262933),pearl=steel(0xe4dfd6,.2),red=steel(0xb1171b,.27);
   const plasma=this.light=new T.MeshBasicMaterial({color:ice,toneMapped:false});
   const back=this.back=group(b.bones.Torso.obj,0,.4,-.427);
   const helm=this.helm=group(b.bones.Head.obj,0,.31,0);
   this.shoulders=[];
   const plate=(g,c,x,y,z,w,h,d,r=0)=>{
     const m=mesh(g,new RoundedBoxGeometry(w,h,d,1,.033),c,x,y,z);
     m.rotation.z=r;return m;
   };
   plate(back,graphite,0,0,-.059,.92,.65,.24);
   for(const [radius,z,mat] of [[.335,-.192,graphite],[.299,-.213,red],[.267,-.23,graphite],[.119,-.263,plasma]]){
     mesh(back,new T.CylinderGeometry(radius,radius,.067,12),mat,0,0,z).rotation.x=PI/2;
   }
   for(let i=0;i<8;i++){
     const a=i*PI/4;
     mesh(back,new T.RingGeometry(.18,.225,8,1,a,.55),plasma,0,0,-.269).rotation.y=PI;
   }
   for(const d of [-1,1]){
     plate(back,pearl,d*.44,.018,-.117,.2,.64,.21,-.23*d);
     plate(back,red,d*.53,.08,-.095,.105,.39,.27,-.23*d);
     plate(back,plasma,d*.435,.02,-.232,.04,.43,.023,-.23*d);
     const pad=group(b.bones.Torso.obj,.76*d,.55,0);
     this.shoulders.push(pad);
     plate(pad,graphite,.023*d,.079,0,.59,.35,.66,-.18*d);
     plate(pad,pearl,.012*d,.194,0,.54,.224,.69,-.22*d);
     plate(pad,red,.239*d,.109,0,.14,.23,.71,-.22*d);
     plate(pad,graphite,.052*d,.304,-.064,.235,.072,.48,-.22*d);
     for(const z of [-.351,.351]){
       plate(pad,plasma,.01*d,.064,z,.393,.04,.028,-.22*d);
       plate(pad,graphite,.122*d,.169,z,.059,.12,.026,-.4*d);
     }
     // Shoulder vanes unfold as the reactor connects.
     plate(pad,graphite,.24*d,.23,-.3,.152,.62,.2,-.69*d);
     plate(pad,red,.28*d,.28,-.3,.12,.53,.231,-.69*d);
     plate(pad,plasma,.31*d,.29,-.42,.046,.365,.018,-.69*d);
     assemble(pad);
     plate(helm,graphite,.574*d,.104,-.091,.147,.397,.595,.17*d);
     plate(helm,red,.626*d,.157,-.098,.083,.22,.58,.17*d);
     plate(helm,plasma,.536*d,.183,-.376,.08,.19,.043,.17*d);
     plate(helm,graphite,d*.35,.222,.379,.329,.086,.161,.094*d);
     plate(helm,plasma,d*.345,.195,.463,.313,.025,.016,.094*d);
     plate(helm,graphite,d*.316,.302,-.046,.13,.082,.527);
     plate(helm,red,d*.316,.341,-.09,.068,.034,.37);
     plate(helm,plasma,d*.366,-.182,-.395,.137,.036,.025);
   }
   assemble(helm);assemble(back);
   this.pearl=pearl;
   this.wings=[];
   // Three overlapping vanes pivot from each side of the reactor housing.
   for(const d of [-1,1]){
     const wing=group(back,d*.32,.08,-.21);
     this.wings.push(wing);
     for(let i=0;i<3;i++){
       const size=1.53-i*.22,angle=.68+i*.51;
       const x=d*Math.sin(angle)*size*.52,y=Math.cos(angle)*size*.52;
       for(const [mat,w,h,z] of [[graphite,.18,size,0],[red,.145,size*.91,-.06],[plasma,.046,size*.84,-.133]]){
         const m=mesh(wing,new T.CylinderGeometry(.008,w,h,5),mat,x,y,z-i*.035);
         m.rotation.z=-d*angle;
       }
     }
     assemble(wing);
   }
   this.diadem=group(helm);
   for(const side of [-1,1]){
     mesh(this.diadem,new T.ConeGeometry(.137,.62,5),graphite,side*.62,.46,-.1).rotation.z=-side*.41;
     mesh(this.diadem,new T.ConeGeometry(.074,.55,5),plasma,side*.62,.46,-.19).rotation.z=-side*.41;
   }
   assemble(this.diadem);
   this.reset();
 }
 reset(){
   this.back.visible=this.helm.visible=false;this.diadem.visible=false;
   this.shoulders.forEach(p=>p.visible=false);
   const b=this.b;
   b.bones.Torso.obj.quaternion.copy(b.bones.Torso.rot);
   b.core.position.set(-.26,1.70,.48);b.core.rotation.set(0,0,0);
 }
 update(fit,energy,beat,brace,s){
   const war=isWar(s);
   this.diadem.visible=war;
   this.pearl.color.setHex(war?0x7f0714:0xe4dfd6);
   this.wings.forEach((wing,i)=>{
     wing.visible=war;
     if(!war)return;
     const open=smooth(warTime(s)+s.time-s.warEnd,0,.58);
     wing.scale.setScalar(Math.max(.001,open));
     wing.rotation.z=(i?1:-1)*((1-open)*1.6+.075*Math.sin(s.time*4.3));
   });
   this.helm.visible=this.back.visible=fit>0;
   this.back.scale.setScalar(Math.max(.001,smooth(fit,0,.58)));
   this.helm.scale.setScalar(Math.max(.001,smooth(fit,.27,1)));
   this.light.color.setHex(war?0xff1e10:ice).multiplyScalar(.095+fit*.12+energy*(.87+beat));
   this.shoulders.forEach((p,i)=>{
     const side=i?1:-1,show=smooth(fit,.08,.85);
     p.visible=show>0;p.scale.setScalar(Math.max(.001,show));
     p.rotation.z=side*((1-show)*-.84+brace*.16);
     p.position.x=side*(.76+.085*energy);
   });
 }
}

// Right hand follows a reachable target. Turn the spine over the planted feet,
// counterbalance with the left arm and recover to the same guard after each cut.
export function combatPose(bot,s,walking,draw,raised,running=0,cycle=0){
 const bones=bot.bones,torso=bones.Torso.obj;
 const p=progress(s),blade=style(s),fin=blade?.finisher,reverse=blade?.reverse;
 const round=blade?.round,rise=s.mode==='rise';
 const center=blade?.at??.5;
 const cut=smooth(p,center-.23,center+.23),brace=smooth(p,0,.21)*(1-smooth(p,.73,1));
 const whip=Math.sin(Math.PI*cut);
 const dir=reverse?-1:1;
 const back=(2*cut-1)*dir*brace;
 const stride=walking?Math.sin(cycle*PI*2)*(1+.55*running):0;
 const power=!s.ultimate&&!p?smooth(s.charge,.09,isWar(s)||!fieldKit(s)?.78:2.2):0;
 const gather=smooth(s.charge,.12,.54)*(1-Math.min(1,power));
 const bracePower=power+.67*gather;
 const bolt=s.dash>0?Math.sin(PI*s.dash/dashDuration(s)):0;
 const recoil=s.hit>0?Math.sin(PI*smooth(.65-s.hit,0,.34)):0;
 const punch=blade?.fist&&p>0,charge=Math.min(1,(s.fistCharge||0)/.65);
 const thrust=punch?smooth(p,center-.21,center)*(1-smooth(p,center+.08,.94)):0;
 const wind=punch?(1-thrust)*brace:charge;
 const turn=punch||charge?.64*wind-.82*thrust:(round?-.23*dir*brace:fin?.18*brace:.56*back)-.23*bracePower;
 torso.quaternion.copy(bones.Torso.rot);
 torso.rotateY(turn);
 torso.rotateX(.26*gather-.12*power+running*.27+thrust*.32-.16*wind+(fin?.43:.14)*whip+(rise?.31*brace*(1-cut):0)+.15*bolt-.17*recoil-.095*raised);
 bones.Head.obj.rotateY(-turn*.78);
 bones.Head.obj.rotateX(.19*gather-.18*power-.12*whip-.16*raised-running*.2);
 bot.core.position.set(-.26,.45,.48).applyQuaternion(torso.quaternion).add(bones.Torso.bind);
 bot.core.quaternion.copy(torso.quaternion);
 const target=new V(-.964+.36*back+.19*whip,1.31+.075*stride+.31*raised+.21*draw,.58+.11*draw);
 if(round){
   target.x-=.38*brace;target.y+=.17*whip;target.z-=.27*brace;
 }else if(rise){
   target.y+=brace*(1.28*cut-.49);target.z+=.32*whip;
 }else if(fin){
   target.x+=.35*brace;target.y+=brace*(.91-1.03*cut);
   target.z+=.19*whip;
 }else{
   target.y+=s.mode==='cross'?(.68*cut-.31)*brace:.12*brace-.08*back;
   target.z+=.165*whip;
 }
 target.z-=running*.31+.76*thrust;
 target.x-=.16*thrust;target.y+=.23*wind;
 target.y-=bolt*.21+.19*gather;target.z-=bolt*.9+.33*power;
 target.x-=.17*bracePower;
 if(p&&blade&&!s.jet&&!s.height){
   for(const side of ['L','R']){
     const foot=side==='L'?1:-1;
     bones['Thigh.'+side].obj.rotateZ(foot*(round?.21:.11)*brace);
     bones['Thigh.'+side].obj.rotateX(-.19*brace+foot*.2*back);
     bones['Shin.'+side].obj.rotateX(.33*brace);
   }
 }
 if(bracePower&&!walking&&!s.jet){
   for(const side of ['L','R']){
     const thigh=bones['Thigh.'+side].obj;
     thigh.rotateZ((side==='L'?1:-1)*.19*bracePower);
     thigh.rotateX(-.21*bracePower);
     bones['Shin.'+side].obj.rotateX(.42*bracePower);
   }
   bot.root.position.y-=.031*bracePower;
 }
 reach(bones,['UpperArm.R','Forearm.R','Hand.R'],target,new V(-1,-1,-.66),1);
 const left=new V(1+.27*brace+.22*power,1.21+.32*brace-.1*stride+.2*power-.16*gather,.32-.73*back+.3*raised-.26*power+running*.44*stride);
 if(punch||charge){
   const hook=s.mode==='hook'||round;
   left.x+=wind*.2-thrust*(hook?1.1:.66);
   left.y+=charge*.32+thrust*(s.mode==='upper'?.86:fin?-.62:.33)+wind*(fin?.93:0);
   left.z+=thrust*1.7-wind*.93;
   if(hook)left.x+=.65*wind;
 }
 left.z+=.72*bolt;left.y+=.2*bolt;
 reach(bones,['UpperArm.L','Forearm.L','Hand.L'],left,new V(1,-1,-.75),1);
 if(punch||charge){
   for(const k of ['Inner','Outer'])bones['Grip'+k+'.L'].obj.rotateZ(k==='Inner'?.35:-.35);
   return {pitch:1.1+.71*thrust,yaw:-.34-1.66*thrust-.37*wind,roll:-.18,brace,whip};
 }
 for(const k of ['Inner','Outer'])bones['Grip'+k+'.R'].obj.rotateZ(k==='Inner'?.17:-.17);
 const pitch=fin?1.15+brace*(-1.51+2.3*cut):1.09+.41*brace+.27*back;
 const spin=fin?-.34+.43*brace:-.34*(1-brace)+back*1.42;
 if(p&&round)return {pitch:1.1+.49*brace,yaw:-.34-1.01*brace,roll:dir*.25*brace,brace,whip};
 if(p&&rise)return {pitch:1.1+brace*(1.05-2.32*cut),yaw:-.34+.62*back,roll:-.24*brace,brace,whip};
 if(p&&s.mode==='cross')return {pitch:1.1+brace*(.92-.97*cut),yaw:spin+turn,roll:-.54*brace,brace,whip};
 if(p&&s.mode==='cut')return {pitch:1.1+.44*brace,yaw:spin+turn,roll:.09*back,brace,whip};
 if(s.mode==='flip'&&p)return {pitch:1.23-.36*brace,yaw:-.22,roll:-.06,brace,whip};
 if((s.mode==='cast'||s.mode==='heavy')&&p)return {pitch:1.46,yaw:back*1.62,roll:back*.32,brace,whip};
 if(s.ultimate&&s.ultimate.t<1.05){
   const q=s.ultimate.t;
   if(s.ultimate.kind==='horizon'){
     const wind=smooth(q,0,.33),sweep=smooth(q,.33,.71),returning=1-smooth(q,.72,1.05);
     const swing=(-1.42*wind+3.18*sweep)*returning;
     return {pitch:1.54,yaw:swing,roll:-.07,brace:1,whip:Math.sin(PI*sweep)};
   }
   return {pitch:1.13-1.57*smooth(q,0,.38)+2.47*smooth(q,.4,.62)-.9*smooth(q,.75,1.05),yaw:0,roll:0,brace:1,whip};
 }
 if(!p&&s.charge>.18){const q=Math.min(1,s.charge);return {pitch:1.14-.92*q,yaw:-1.25*q,roll:.36*q,brace:q,whip};}
 return {pitch:pitch-raised*1.12+bolt*.54,yaw:spin+turn-bolt*1.65,roll:fin?-.11:back*.34-.13,brace,whip};
}
