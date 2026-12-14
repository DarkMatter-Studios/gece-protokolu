import * as T from 'three';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {buildWorks,group,mesh,box,tube,ring,shadow,red,ice,ivory,iron} from './works.js';
import {sword,enemy,mentor} from './actors.js';
import {scars,surface,fracture} from './fault.js';
import {Hazards} from './hazards.js';
import {hues} from './beasts.js';
import {airborne,altitude} from './threats.js';
import {Impulse} from './impulse.js';
import {Surge} from './surge.js';
import {region} from './regions.js';
import {Valley} from './valley.js';
import {style,spinAngle} from './combos.js';
import {isWar} from './upgrades.js';
import {Mitril,combatPose} from './mitril.js';
import {Energy} from './energy.js';
import {dashDuration} from './moves.js';
import {progress} from './state.js';
import {gait,pose} from '../scene/gait.js';
import {follow} from './orbit.js';
import {sites} from './state.js';
const hovertint=k=>k==='lancer'?0xff7c16:k==='titan'?0xff4422:k==='wisp'?0x70c5ff:k==='manta'?0x32ffdf:k==='reaper'?0xff4687:k==='spire'?0xffb323:k==='hornet'?0xffc14a:k==='warden'?0xe498ff:red;
const V=T.Vector3,PI=Math.PI,ease=T.MathUtils.smoothstep;
const path={from:new V(),to:new V(0,0,1.35),delta:0};
const sky=new T.Color(0xb1b9bb),night=new T.Color(0x241c1d);
export class FieldView {
 constructor(world){
   this.world=world;
   this.bot=world.robox;
   const sc=this.scene=new T.Scene();
   this.camera=new T.PerspectiveCamera(49,1,.05,116);
   this.env=buildWorks(sc);
   sc.background=night.clone();sc.fog=new T.FogExp2(0x808486,.034);
   this.hemi=new T.HemisphereLight(0xfff4e7,0x665454,1.4);
   this.key=new T.DirectionalLight(0xffefda,2.34);this.key.position.set(5,10,3);
   this.key.castShadow=true;this.key.shadow.mapSize.set(1024,1024);
   Object.assign(this.key.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.2,far:30});
   this.key.shadow.camera.updateProjectionMatrix();this.key.shadow.bias=-.00065;this.key.shadow.normalBias=.025;
   this.rim=new T.DirectionalLight(red,2.13);this.rim.position.set(-1,1,-4);
   this.lamp=new T.PointLight(red,16,10);this.lamp.position.set(-2,2.9,9);
   this.glow=new T.PointLight(ice,0,5);
   sc.add(this.hemi,this.key,this.key.target,this.rim,this.lamp,this.glow);
   this.master=mentor(sc);this.master.rotation.y=-PI/2;
   this.blade=sword(sc);
   this.energy=new Energy(sc);
   this.impulse=new Impulse(sc);this.hazards=new Hazards(sc);
   this.pieces=Array.from({length:18},(_,i)=>box(sc,i%2?0xb45731:iron,0,0,0,.05+i%4*.023,.074,.051));
   this.foes=[];this.shots=[];
   this.reflection=clone(this.bot.root);
   sc.add(this.reflection);
   this.pairs=[];
   const nodes=[];this.bot.root.traverse(o=>nodes.push(o));
   let j=0;
   this.reflection.traverse(o=>{
     const orig=nodes[j++];
     if(o.isLight)o.visible=false;
     if(o.isMesh)o.castShadow=false;
     if(o.isBone)this.pairs.push([o,orig]);
     if(orig===this.bot.ring||orig===this.bot.marker)o.visible=false;
   });
   this.armor=new Mitril(this.bot);
   this.surge=new Surge(this);
   this.scars=scars(sc);this.marks=[];
   this.floor=(x,z)=>surface(this.marks,x,z);
   this.energy.floor=this.floor;
   this.hatch=group(this.bot.root,.43,1.62,.47);
   box(this.hatch,iron,-.235,0,0,.46,.31,.035);
   box(this.hatch,ivory,-.235,.051,.023,.29,.021,.016,true);
   this.shadow=shadow(sc,.54);
   this.step=0;
   this.wrecks=[];
   this.tower=group(sc,4,5.64,-8);
   this.sweep=mesh(this.tower,new T.ConeGeometry(2.2,10,22,1,true),
     new T.MeshBasicMaterial({color:red,transparent:true,opacity:.065,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}),
     0,-2.67,4.14);
   this.sweep.rotation.x=-1;
   this.pool=ring(this.tower,red,0,-5.61,8.44,2.18,.03);
   this.pool.scale.y=1.55;
   this.pool.material.transparent=true;this.pool.material.opacity=.42;
   const bits=new T.BoxGeometry(1,1,1);
   this.chips=new T.InstancedMesh(bits,new T.MeshStandardMaterial({roughness:.57}),64);
   this.chips.frustumCulled=false;
   this.chips.count=0;
   sc.add(this.chips);

   tube(this.tower,iron,0,-2.83,0,.141,5.72);
   box(this.tower,iron,0,0,0,.92,.61,.89);
   box(this.tower,red,0,.04,.46,.67,.135,.045,true);
   this.splitTower=fracture([this.tower]);
   const dust=[];
   for(let n=0;n<550;n++)dust.push(Math.sin(n*711)*16,n%321/44,Math.cos(n*861)*31-13);
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(dust,3));
   this.dust=new T.Points(geo,new T.PointsMaterial({size:.034,color:0xffe8cf,opacity:.49,transparent:true,depthWrite:false}));
   sc.add(this.dust);
 }
 impact(f,t,broken){
   this.energy.impact(f.x,f.z,broken);
   if(this.wrecks.length>=4)this.wrecks.shift();
   this.wrecks.push({x:f.x,z:f.z,t,broken});
 }
 fragments(t){
   this.wrecks=this.wrecks.filter(a=>t-a.t<1.6);
   const dummy=new T.Object3D();
   let n=0;
   for(const a of this.wrecks){
     const q=t-a.t,ground=this.floor(a.x,a.z);
     for(let i=0;i<(a.broken?16:7);i++){
       const rad=q*(1+i%5*.42),y=Math.max(.08,1+q*(1.2+i%6*.51)-6.7*q*q);
       const d=(a.broken?.095:.034)*Math.max(0,1-ease(q,.89,1.56));
       dummy.position.set(a.x+rad*Math.sin(i*5),y+ground,a.z+rad*Math.cos(i*5));
       dummy.rotation.set(q*7,i*3,q*9);
       dummy.scale.set(d*1.4,d*.67,d*2.1);dummy.updateMatrix();
       this.chips.setMatrixAt(n,dummy.matrix);this.chips.setColorAt(n++,new T.Color(i%3?0x493b35:0xff7027));
     }
   }
   this.chips.count=n;
   if(n){this.chips.instanceMatrix.needsUpdate=true;this.chips.instanceColor.needsUpdate=true;}
 }
 attach(){
   this.wrecks=[];this.energy.reset();this.impulse.reset();this.armor.reset();
   this.world.cameraCtrl.controls.enabled=false;
   this.bot.setChapterLimbs(3,true);this.bot.placeInstant(new V(),1);
   this.scene.add(this.bot.root);
   this.bot.root.traverse(o=>{if(o.isMesh)o.castShadow=true;});
 }
 detach(){
   this.world.scene.add(this.bot.root);
   this.armor.reset();this.hatch.visible=false;
   this.bot.root.rotation.set(0,0,0);
   this.bot.root.scale.setScalar(.515);
 }
 project(point){
   const p=new V(point.x,(point.y??1.6)+this.floor(point.x,point.z),point.z).project(this.camera);
   return {x:(p.x+1)*50,y:(1-p.y)*50,behind:p.z>1};
 }
 render(s,dt,walking,target,run=false){
   const b=this.bot,root=b.root,cam=this.camera,t=s.time,u=s.age;
   const film=s.phase==='memory',old=film&&u>=8&&u<59,clean=old&&u<21;
   const test=film&&u>=47&&u<59;
   const flash=s.phase==='ignite',drawing=s.phase==='draw';
   const env=this.env,aspect=cam.aspect=innerWidth/innerHeight;
   const marks=this.marks=this.scars(s);
   const terrain=this.floor(s.x,s.z);
   this.overGap=marks.some(a=>a.kind==='skycut'&&a.amount>.12&&
     Math.abs((s.x-a.x)*Math.cos(a.yaw)-(s.z-a.z)*Math.sin(a.yaw))<a.amount*1.48);
   this.shadow.visible=!this.overGap;
   const wild=s.phase==='end'&&s.z< -33;
   const open=wild?ease(-s.z,37,52):0;
   if(wild)this.valley??=new Valley(this.scene);
   if(this.valley)this.valley.g.visible=wild;
   cam.far=wild?460:116;
   const outside=test?1:ease(8-s.z,0,4);
   const door=s.opened?ease(s.time-(s.doorTime??-1),0,.8):0;
   env.door.position.y=door*4.2;
   env.mirror.visible=this.reflection.visible=film&&!test;
   env.roof.visible=film&&!test;
   env.back.visible=film;
   env.hatch.position.y=s.phase==='end'?ease(u,0,1.15)*4.3:0;
   env.building.visible=!test;
   env.gates.visible=!test;
   env.barrier.visible=!s.camp;
   for(const [id,v] of Object.entries(env.stations)){
     const done=id==='grid'?s.link:id==='safe'?s.camp:id==='shelter'?s.phase==='end':s[id];
     v.material.color.setHex(done?0x82e9aa:id==='relay'?red:ivory);
   }
   this.scene.background.copy(night).lerp(sky,outside);
   this.scene.fog.color.copy(this.scene.background);
   this.scene.fog.density=clean?.012:.032-.0258*open;
   if(open){
     const {palette,blend}=region(s.x,s.z);
     this.scene.fog.color.setRGB(.78,.44,.29).lerp(this.rim.color.setHex(palette[4]),blend);
     this.scene.fog.density+=.0035*blend;
   }
   this.key.color.setHex(open?0xffd3a1:0xffefda);
   this.hemi.color.setHex(open?0xffe2ca:0xfff4e7);
   this.dust.position.set(s.x+Math.sin(t*.14),terrain+.55*Math.sin(t*.41),open?s.z+11:Math.sin(t*.07)*2);
   this.master.visible=old&&!test;this.master.position.y=-.025+.008*Math.sin(t*2);
   this.master.rotation.z=.07*Math.sin(u*.67);
   this.hemi.intensity=clean?2.16:1.04+outside*.45;
   this.key.intensity=old&&!clean&&!test?.68:2.38;
   const windup=s.ultimate?ease(s.ultimate.t,0,.46)*(1-ease(s.ultimate.t,.57,.76)):Math.min(1,s.charge/2.2)*.54;
   const dim=1-windup*(this.energy.reduced?.19:.5);
   this.key.intensity*=dim;this.hemi.intensity*=dim;
   this.lamp.color.setHex(clean?ivory:red);
   this.lamp.intensity=clean?17:old||s.alarm&&s.phase==='battle'?14+10*Math.sin(t*6):12;
   this.rim.color.setHex(clean?ivory:red);this.rim.intensity=outside?1.15:2.34;
   this.tower.rotation.y=flash&&u>5?-1.1+ease(u,5,5.8)*.48:s.phase==='battle'?Math.atan2(s.x-4,s.z+8):-.51+Math.sin(t*.45)*.57;
   this.sweep.visible=this.pool.visible=!s.relay&&!film;
   this.fragments(t);
   const now=film?(old?11.8-1.27*ease(u,11,17):11.2-.81*ease(u,61,66)):s.z;
   const yaw=film?(old?PI-ease(u,25,32)*1.5:PI):s.yaw;
   const running=run&&walking&&!s.jet&&!s.dash&&!s.slash&&!s.ultimate;
   const stride=walking&&!s.jet&&!s.dash&&!s.height;
   this.sprint=T.MathUtils.damp(this.sprint||0,running&&stride?1:0,14,dt);
   this.step=stride?(this.step+dt*(s.active?1.35:1.12)*(1+.6*this.sprint))%1:0;
   const q=film?old?ease(u,11,17):ease(u,61,66):walking?this.step:0;
   b.update(t,dt);b.marker.visible=b.ring.visible=false;
   const rhythm=flash&&u>1.2?(u-1.2)%1.42:t%1.42;
   const beat=Math.exp(-rhythm*7)+.55*Math.exp(-Math.abs(rhythm-.21)*15);
   b.power(null,beat);
   const swing=progress(s),load=Math.sin(PI*swing)**2;
   const blade=style(s),turn=spinAngle(s,swing);
   const dash=Math.sin(PI*s.dash/dashDuration(s));
   const advance=load*(s.lunge?.68:blade?.fist?.34:.129);
   root.position.set(s.x,.022-.034*Math.sin(q*PI*5)**2-load*(blade?.finisher?.128:.055)-dash*.085+.066*this.sprint*Math.sin(2*PI*q)**2,now);
   root.position.x+=advance*Math.sin(yaw);root.position.z+=advance*Math.cos(yaw);
   root.rotation.set(.25*dash,yaw+turn,(s.hit?.06*Math.sin(t*40):0)+(s.mode==='cyclone'?.36*load:0),'YXZ');
   pose(b,gait(path,q,4),4,1);
   if(!film&&(this.sprint||dash)){
     for(const side of ['L','R']){
       const sign=side==='L'?1:-1,step=sign*Math.sin(2*PI*q);
       b.bones['Thigh.'+side].obj.rotateX(this.sprint*.39*step+dash*(sign>0?-.99:.83));
       b.bones['Shin.'+side].obj.rotateX(this.sprint*.77*Math.max(0,step)+dash*(sign>0?1.16:.41));
     }
   }
   const flip=s.mode==='flip'?progress(s):0;
   const airborne=ease(s.height,0,.73);
   const turnOver=PI*2*ease(flip,0,.97);
   if(s.height>0||turnOver){
     for(const side of ['L','R']){
       b.bones['Thigh.'+side].obj.rotateX(-(side==='L'?1.2:.61)*airborne);
       b.bones['Shin.'+side].obj.rotateX(airborne*(side==='L'?1.38:.96));
     }
     root.position.y+=s.height+.73*(1-Math.cos(turnOver));
     root.position.z-=.73*Math.sin(turnOver)*Math.cos(yaw);
     root.position.x-=.73*Math.sin(turnOver)*Math.sin(yaw);
     root.rotation.x+=turnOver;
   }
   this.shadow.scale.setScalar(1-airborne*.27);
   root.position.y+=terrain;
   this.shadow.position.set(s.x,.036+terrain,now);
   this.shadow.rotation.x=-PI/2-Math.atan(this.floor(s.x,s.z+.5)-this.floor(s.x,s.z-.5));
   this.shadow.rotation.y=-Math.atan(this.floor(s.x+.5,s.z)-this.floor(s.x-.5,s.z));
   this.key.target.position.copy(root.position);
   this.key.position.copy(root.position).add(open?new V(-5,7,-4):new V(5,10,3));
   if(old){
     b.bones.Head.obj.rotateY(.29*Math.sin(u*.65));
     b.bones['UpperArm.L'].obj.rotateX(-.91);
     b.bones['Forearm.L'].obj.rotateX(-.45);
     if(u>42){
       b.leds.forEach(mat=>mat.emissiveIntensity*=1-ease(u,42,47));
       b.cell.material.uniforms.power.value*=1-ease(u,44,47);

     }
   }
   this.hatch.visible=old;
   this.hatch.rotation.y=1.7*ease(u,32,37);

   this.reflection.position.copy(root.position);this.reflection.position.z=16-now;
   this.reflection.rotation.y=PI-yaw;
   if(this.reflection.visible)for(const [o,orig] of this.pairs){
     o.position.copy(orig.position);o.quaternion.copy(orig.quaternion);
   }
   const held=!!s.programs.lock&&s.phase!=='take';
   const pull=drawing?ease(u,.53,1.69):held?1:0;
   const fit=flash?ease(u,2.68,4.18):s.active?1:0;
   const ignition=flash?ease(u,2.12,2.75):s.active?1:0;
   const raised=flash?ease(u,.2,2.4)*(1-ease(u,4.8,6)):0;
   let grip={pitch:1.1,yaw:-.34,roll:0,brace:0};
   if(held||s.phase==='lock'&&u<.95){
     const reach=s.phase==='lock'?Math.sin(u*PI/.95):drawing?1-pull:0;
     grip=combatPose(b,s,stride,reach,raised,this.sprint,q);
   }
   this.armor.update(fit,ignition,beat,grip.brace,s);
   if(fit>0&&s.jet){
     const bank=walking?.3:.065;
     const thrust=Math.min(1,Math.abs(s.vy)/10);
     b.bones.Torso.obj.rotateX(bank-.085*thrust);
     b.core.rotation.x+=bank-.085*thrust;
     b.bones.Head.obj.rotateX(-bank*.72);
     for(const side of ['L','R']){
       b.bones['Thigh.'+side].obj.rotateX(walking?.74:.29);
       b.bones['Shin.'+side].obj.rotateX(-.36+.25*thrust);
     }
   }
   const sword=this.blade;
   const hand=b.bones['Hand.R'].obj.localToWorld(new V(0,.195,.01));
   sword.g.position.set(0,2.24,-4).lerp(hand,pull);
   if(drawing)sword.g.position.y+=.85*Math.sin(PI*pull);
   if(s.phase==='lock'&&u<.62)sword.g.position.x=.029*Math.sin(39*u);
   sword.g.rotation.set((1-pull)*PI+pull*grip.pitch,yaw+turn+grip.yaw,grip.roll*pull+raised*.19,'YXZ');
   if(turnOver){
     const axis=new V(Math.cos(yaw),0,-Math.sin(yaw));
     sword.g.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis,turnOver));
   }
   sword.luminous.color.setHex(isWar(s)?0xff1810:swing&&blade?blade.color:s.active||flash&&u>.94?ice:0x40312d);
   if(s.active||flash&&u>.94)sword.luminous.color.multiplyScalar(1.22+beat*1.64+s.charge);
   sword.blade.visible=ignition>0;
   sword.shell.forEach((el,i)=>{
     el.visible=ignition<1;
     el.position.x=(i?1:-1)*(.095+ignition*.69);el.position.y=-1.8*ignition**2;
     el.rotation.z=(i?-1:1)*ignition*.85;
   });
   const end=sword.g.localToWorld(new V(0,2,0));
   this.glow.color.setHex(isWar(s)?0xff1b0c:ice);
   this.glow.position.copy(end).lerp(hand,.44);
   this.glow.intensity=flash&&u>2.2&&u<4.4?3.1+beat*1.5:s.active?.85+.57*beat:0;
   this.pieces.forEach((o,i)=>{
     o.visible=flash&&ignition>0&&u<4;
     if(o.visible){
       const k=u-2;
       o.position.copy(hand).add(new V(k*Math.sin(i)*1.6,Math.max(.04-hand.y,1+k*(i%4)-4.9*k*k),Math.cos(i)*k*1.7));
       o.rotation.set(i,k*6,i+k*4);
     }
   });
   this.drawFoes(s,target);
   this.hazards.draw(s,this.floor,this.energy.reduced);
   const look=new V(s.x,terrain+.84+s.height,now),p=new V();
   cam.up.set(0,1,0);cam.fov=aspect<.82?64:51;
   if(film){
     cam.fov=aspect<.82?62:41;
     if(u<8){look.set(0,1.28,now);p.set(1.6+u*.19,1.78,9.47);}
     else if(u<21){p.set(-3.28+ease(u,8,21)*.78,1.58,9.15);look.set(.57,1.07,now-.26);}
     else if(u<31){p.set(-1.3,1.76,13.55);look.set(.42,1.14,10);}
     else if(u<47){p.set(-1.04+ease(u,31,47),1.21,12.92);look.set(.52,1.07,10.54);}
     else if(test){look.set(0,1.43,-4);p.set(2.5-(u-47)*.12,1.67,-.8);}
     else{p.set(-1.6+ease(u,59,70),1.94,13.83);look.set(0,1.05,9.15);}
   }else if(flash||drawing){
     const a=flash?yaw-.92+ease(u,.5,5.78)*1.59+ease(u,5.75,8.4)*(PI-.67):yaw+.73+ease(u,0,2.8)*.57;
     const dist=(flash?3.03+1.59*ease(u,1.87,2.65)-.74*ease(u,3.44,4.7)+1.64*ease(u,5.17,8.2):3.8)+Math.max(0,1-aspect)*2.3;
     look.y=flash?1.02+raised*.4:1.26;
     p.copy(look).add(new V(Math.sin(a)*dist,flash?.39+ease(u,5.45,8.36)*1.93:.6,Math.cos(a)*dist));
   }else{
     
     follow(s,cam,p,look,this.floor,wild,this.energy.reduced);
   }
   cam.position.copy(p);cam.lookAt(look);cam.updateProjectionMatrix();cam.updateMatrixWorld();
   const spine=b.bones.Torso.obj.localToWorld(new V(0,.4,-.735));
   env.quake(marks);env.split(marks);this.splitTower(marks);
   if(wild){this.valley.split(marks);this.valley.quake(marks);this.valley.paint(marks);}
   this.surge.update(s,this,dt,cam,hand,end);
   this.impulse.update(s,this,dt);
   this.energy.update(s,cam,dt,hand,end,b.contactPoint(),spine,ignition);
   if(wild)this.valley.update(s,cam);
   this.world.renderer.render(this.scene,cam);
 }
 drawFoes(s,target){
   while(this.foes.length<s.foes.length)this.foes.push(enemy(this.scene));
   this.foes.forEach((o,i)=>{
     const f=s.foes[i];o.g.visible=!!f;if(!f)return;
     o.variant(f.type);
     const hovering=airborne(f.type);
     const cast=f.cast,channel=cast?Math.min(1,cast.t/cast.wind):0;
     o.g.position.set(f.x,this.floor(f.x,f.z),f.z);o.g.rotation.y=f.aim;
     o.eye.color.setHex(cast?cast.ult?0xff216c:0xff5b22:f.flash>0||f.prep>0?ivory:hues[f.type]??hovertint(f.type));o.fin.visible=f.type==='sentinel'||f.ranged&&!f.type;
     o.steel.emissive.setHex(f.flash>0?0xff5532:0x000000);
     const wind=cast?channel:f.prep>0?1-f.prep/(f.wind??(f.ranged?1.05:.83)):0;
     const hit=(f.flash||0)/.26,thrust=(f.recoil||0)/.29;
     const lunge=Math.sin(PI*thrust);
     o.body.position.y=altitude(f)+(f.type==='behemoth'?1.88:f.type==='titan'?1.23:.84)+.037*Math.sin(s.time*10)-.11*wind-(f.stun?.18:0);
     if(f.type==='titan')o.body.position.y+=.24*wind-.22*lunge;
     o.body.position.z=.32*lunge-.13*wind-.24*hit;
     o.body.rotation.x=-.38*hit-.22*wind+.27*lunge+.07+(f.rush?.29:0)+(f.stun?.48:0);
     o.body.rotation.y=f.type==='reaper'?wind*1.25-lunge*2.4:.45*wind-.46*thrust;
     o.body.rotation.z=hovering?.13*Math.sin(s.time*3+f.id)+(f.strafe?f.turn*.31:0):0;
     if(f.type==='oracle')o.body.rotation.z=s.time*(1.1+channel*.6);
     if(f.type==='harpy')o.body.rotation.x+=.24*Math.sin(8*s.time)+(f.rush?.58:0);
     if(f.type==='medusa')o.body.scale.y=.92+.14*Math.sin(s.time*4);
     if(f.type==='weaver')o.body.rotation.z=.084*Math.sin(15*s.time);
     o.arms.forEach((arm,k)=>{
       const reach=k===0||f.ranged;
       arm.rotation.x=reach?-1.32*wind-1.78*thrust:.51*wind+.86*thrust;
       arm.rotation.z=(k?1:-1)*(.14+.36*hit+.34*wind);
     });
     o.legs.forEach((l,i)=>l.rotation.x=(i?1:-1)*(f.prep?.17:thrust?.26:Math.sin(s.time*11)*.47));
     o.danger.scale.setScalar(f.type==='titan'?2.38:f.type==='warden'?1.64:f.type==='bastion'?1.43:f.type==='reaper'?1.34:1);
     const rush=f.type==='lancer';
     o.danger.visible=f.prep>0&&!f.ranged&&!rush;
     o.aim.visible=f.prep>0&&(f.ranged||rush);
     o.aim.scale.set(rush?6+wind*17:1,1,rush?1.03:1);
     o.aim.material.color.setHex(rush&&wind>.77?ivory:red);
     if(f.type==='titan'){
       o.danger.visible=f.prep>0||thrust>0;
       o.danger.material.color.setHex(wind>.76||thrust>0?ivory:red);
       if(thrust>0)o.danger.scale.setScalar(2.38*(1-thrust));
     }else o.danger.material.color.setHex(red);
     o.lock.visible=target===f.id;
   });
   while(this.shots.length<s.bolts.length)this.shots.push(box(this.scene,red,0,0,0,.16,.16,.73,true));
   this.shots.forEach((o,i)=>{
     const b=s.bolts[i];o.visible=!!b;if(!b)return;
     o.position.set(b.x,.9+(b.alt||0)+this.floor(b.x,b.z),b.z);o.rotation.y=b.angle;
   });
 }
}
