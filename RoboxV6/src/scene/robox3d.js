import * as T from 'three';
import {gait,pose} from './gait.js';
import {addMarkings} from './markings.js';
import {reactorLens} from './discharge.js';
const STRIKE = 4.34, HEART = 6.36;
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import modelURL from '../models/RoboxV3.glb?url&inline';

const parts = ['Arm.L', 'Leg.L', 'Leg.R', 'Head', 'Arm.R'];
const joints = ['Shoulder.L', 'Thigh.L', 'Thigh.R', 'Head', 'Shoulder.R'];
const offsets = [[1.12,.12,0],[.9,.05,.66],[-.9,.05,.66],[0,.86,0],[-1.12,.12,0]];
const ease = x => T.MathUtils.smoothstep(x,0,1);
const yaw = d => Math.PI/2 - d*Math.PI/2;
const scale = .62;
const rest = i => i >= 3 ? .012 : i===2 ? -.365 : -.405;

export class Robox3D {
  constructor() {
    this.root = new T.Group();
    this.root.scale.setScalar(scale);
    this.stage = 0;
    this.bones = {};
    this.modules = [];
    this.leds=new Set();
    this.gaps = parts.map(()=>0);
    this.targets = [...this.gaps];
    this.hangar = true;
    this.hangarYaw = -.37;
    this.hangarIdle = true;
    this.groundY = 0;
    this.getGroundY = null;
    this.ready = this.load();
    this.flash = new T.PointLight(0xff241b,0,2.5);
    this.root.add(this.flash);
    this.ring = new T.Mesh(new T.RingGeometry(.63,.66,48),
      new T.MeshBasicMaterial({color:0xfff6e3,transparent:true,side:T.DoubleSide,depthWrite:false}));
    this.ring.rotation.x=-Math.PI/2;
    this.root.add(this.ring);
    this.marker=new T.Mesh(new T.ConeGeometry(.19,.34,4),new T.MeshBasicMaterial({color:0xffffff}));
    this.marker.rotation.x=Math.PI/2;
    this.root.add(this.marker);
    this.core=new T.Group();
    this.core.position.set(-.26,1.70,.48);
    this.root.add(this.core);
    const casing=new T.Mesh(new T.CylinderGeometry(.157,.157,.07,20),new T.MeshStandardMaterial({color:0x292627,metalness:.68}));
    casing.rotation.x=Math.PI/2;
    this.core.add(casing);
    this.cell=reactorLens();
    this.cell.position.z=.034;
    this.core.add(this.cell);
    const ring=new T.Mesh(new T.TorusGeometry(.123,.012,6,24),new T.MeshStandardMaterial({color:0xada6a3,metalness:.64}));
    ring.position.z=.045;
    this.core.add(ring);
    this.pulse=new T.PointLight(0xff1811,0,1.26);
    this.pulse.position.z=.19;
    this.core.add(this.pulse);
    // Crisp warm front-key + cool rim highlight attached to Robox so it stands out unmistakably in Little Nightmares 2 shadows
    this.rimKey = new T.PointLight(0x9ad8eb, 1.45, 5.0);
    this.rimKey.position.set(-0.7, 2.4, -0.85);
    this.root.add(this.rimKey);
    this.heroKey = new T.PointLight(0xfff0d6, 1.65, 5.4);
    this.heroKey.position.set(0.55, 2.35, 1.45);
    this.root.add(this.heroKey);
  }

  async load() {
    // Embedded GLB works with file:// without network requests.
    const data = Uint8Array.from(atob(modelURL.split(',')[1]), c=>c.charCodeAt(0));
    const {scene,parser} = await new GLTFLoader().parseAsync(data.buffer,'');
    this.root.add(scene);
    scene.updateWorldMatrix(true,true);
    scene.traverse(obj=>{
      const node = parser.associations.get(obj)?.nodes;
      const id = parser.json.nodes[node]?.name;
      if(obj.isBone) {
        this.bones[id] = {
          obj, bind:this.root.worldToLocal(obj.getWorldPosition(new T.Vector3())), pos:obj.position.clone(), rot:obj.quaternion.clone(),
          inverse:obj.parent.getWorldQuaternion(new T.Quaternion()).invert()
        };
      } else if(parts.includes(id)) this.modules[parts.indexOf(id)]=obj;
      if(obj.isMesh) {
        if(obj.material.emissiveIntensity>0 && obj.material.emissive.getHex()!==0) {
          this.leds.add(obj.material);
          obj.material.color.setHex(0x130d0d);
          obj.material.emissive.setHex(obj.material.name==='Charge'?0xff4d2e:0xfff4df);
        }
        if(obj.material.name==='Safety enamel') obj.material.color.setHex(0xc93b2b);
        if(obj.material.roughness !== undefined) obj.material.roughness = Math.min(0.82, Math.max(0.32, obj.material.roughness));
        obj.castShadow=true;
        obj.receiveShadow=true;
        obj.frustumCulled=false;
      }
    });
    if(!joints.every((j,i)=>this.modules[i] && this.bones[j])) throw Error('Eksik Robox modülü');
    addMarkings(this);
    this.refresh();
  }

  // Display a static copy of the actual salvage module on the target pad.
  pickup(i) {
    const model = new T.Group();
    this.modules[i].traverse(o=>{
      if(!o.isMesh) return;
      const m=new T.Mesh(o.geometry.clone(),o.material.clone());
      if (o.material.map) m.material.map=o.material.map.clone();
      model.add(m);
    });
    const center=new T.Box3().setFromObject(model).getCenter(new T.Vector3());
    model.children.forEach(m=>m.position.sub(center));
    model.scale.setScalar(scale);
    model.userData.center=center;
    return model;
  }

  refresh() {
    this.modules.forEach((obj,i)=>obj.visible=this.hangar || i===4 || i<this.stage);
  }
  showHangar() {
    this.hangar=true;
    this.hangarYaw=-.37;
    this.hangarIdle=true;
    this.stage=4;
    this.targets.fill(0);
    this.gaps.fill(0);
    this.placeInstant(new T.Vector3(),1);
    this.refresh();
  }
  setHangarYaw(angle, idle = false) {
    this.hangarYaw = angle;
    this.hangarIdle = idle;
  }
  toggle(i) {
    this.targets[i]=1-this.targets[i];
    return this.targets[i]===1;
  }
  setChapterLimbs(level,done) {
    this.hangar=false;
    this.stage=Math.min(4,level+Number(done));
    this.gaps.fill(0);
    this.targets.fill(0);
    this.refresh();
  }
  setLimbStage(stage) {
    this.hangar=false;
    this.stage=T.MathUtils.clamp(Number(stage)||0,0,4);
    this.gaps.fill(0);
    this.targets.fill(0);
    this.refresh();
  }
  legCount() { return T.MathUtils.clamp(this.stage-1,0,2); }
  placeInstant(pos,d) {
    this.move=null;
    this.bonk=0;
    this.groundY=(pos?.y||0)+0.025;
    this.root.position.set(pos.x, this.groundY + rest(this.stage), pos.z);
    this.root.rotation.y=yaw(d);
  }
  playStep(from,to,dir,next,action,duration) {
    const delta=yaw(next)-yaw(dir);
    this.move={from:from.clone(),to:to.clone(),start:performance.now(),duration,action,
      angle:yaw(dir),delta:Math.atan2(Math.sin(delta),Math.cos(delta))};
  }
  playBonk() { this.bonk=.35; }

  contactPoint() {
    return this.cell.localToWorld(new T.Vector3(0,0,.102));
  }

  power(time,beat) {
    const off=time!==null && time<HEART;
    const waking=time!==null ? T.MathUtils.smoothstep(time,HEART,HEART+2.4) : 1;
    const energy=this.cell.material.uniforms;
    energy.time.value=time??performance.now()/1000;
    energy.pulse.value=beat;
    const residual=off && time>=STRIKE ? .28*Math.exp(-(time-STRIKE)*1.6) : 0;
    energy.power.value=off ? residual : .86+.26*beat;
    this.pulse.intensity=off?residual*.45:.1+beat*1.15;
    for(const mat of this.leds) mat.emissiveIntensity=off?0:waking*1.52+beat;
    if(time!==null) {
      this.marker.visible=this.ring.visible=false;
      const shock=time<STRIKE?0:Math.exp(-8*(time-STRIKE))*Math.sin(44*(time-STRIKE));
      const lift=ease((time-HEART-1.67)/1.82);
      this.root.position.y=-.294+.049*lift+beat*.018+shock*.027;
      this.root.rotation.z=-.27*(1-lift)+beat*.023+shock*.09;
      const upper=this.bones['UpperArm.R'], elbow=this.bones['Forearm.R'];
      upper.obj.quaternion.copy(upper.rot);
      upper.obj.rotateX(-.59+.75*lift+.14*shock);
      elbow.obj.quaternion.copy(elbow.rot);
      elbow.obj.rotateX(.12+.53*Math.sin(Math.PI*lift)+.17*beat);
      for (const side of ['Inner','Outer']) {
        const b=this.bones['Grip'+side+'.R'];
        b.obj.quaternion.copy(b.rot);
        b.obj.rotateZ((side==='Inner'?1:-1)*(.23*(1-lift)+beat*.09));
      }
    }
  }

  update(t,rawDt) {
    if(!this.bones.Pelvis) return;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    const m=this.move;
    const q=m?Math.min(1,(performance.now()-m.start)/m.duration):1;
    const docking=m?.action==='collect';
    const walking=m && !m.from.equals(m.to);
    const g=gait(m,q,this.stage);
    const lock=docking?ease((q-.67)/.08):0;
    const settle=docking && q>.75?Math.sin((q-.75)*53)*Math.exp(-(q-.75)*17):0;
    const stage=this.stage;
    const base=docking?T.MathUtils.lerp(rest(stage-1),rest(stage),ease((q-.14)/.52)):rest(stage);
    if(m) {
      const interp = walking ? g.progress : ease(q);
      this.root.position.lerpVectors(m.from,m.to,interp);
      this.groundY = (this.getGroundY
        ? this.getGroundY(this.root.position.x, this.root.position.z)
        : T.MathUtils.lerp(m.from.y, m.to.y, interp)) + 0.025;
      this.root.rotation.y=m.angle+m.delta*g.turn;
      if(q>=1) this.move=null;
    }
    this.bonk=Math.max(0,(this.bonk||0)-dt);
    this.root.rotation.z=this.bonk*.39*Math.sin(this.bonk*44);
    const support=walking?Math.sin(g.p*Math.PI)**2:0;
    const compress=walking && stage>=3?.042*Math.sin(g.swing*Math.PI)**2:0;
    const isVault=m && (m.action==='vault' || m.action==='as');
    const vaultArc=isVault?Math.sin(q*Math.PI)*0.82:0;
    this.root.position.y=this.groundY+base-compress-.022*settle+vaultArc;
    if(walking && stage<3) {
      this.root.rotation.z=(stage===0 || g.index%2===0?1:-1)*.038*support;
      this.root.position.y-=.014*support;
    }
    if(this.hangar) {
      this.root.rotation.y=this.hangarYaw+(this.hangarIdle?.12*Math.sin(.58*t):0);
      this.root.position.y=.09+.024*Math.sin(t*1.7);
    }
    let light=0;
    for(const [i,j] of joints.entries()) {
      const {obj,pos,inverse,rot}=this.bones[j];
      let gap=this.gaps[i];
      if(this.hangar) {
        gap+=T.MathUtils.clamp(this.targets[i]-gap,-dt*1.35,dt*1.35);
        this.gaps[i]=gap;
      } else if(docking && i===stage-1) gap=1-ease((q-.28)/.46);
      const slide=ease(gap);
      const offset=new T.Vector3(...offsets[i]).multiplyScalar(slide);
      if(docking && i===stage-1) {
        const align=ease((q-.04)/.37);
        const seat=1-.8*ease((q-.4)/.24)-.2*lock;
        offset.set(i===3?0:i===2?-1:1,i===3?.72:.05,0).multiplyScalar(seat);
        if(m.pickup) {
          const start=this.root.worldToLocal(m.pickup.clone()).sub(m.center);
          offset.lerp(start,1-align);
        }
        if(i===1 || i===2) offset.y+=Math.max(0,.025-this.root.position.y)*align*(1-lock)/scale;
        offset.y+=.24*Math.sin(Math.PI*align);
        offset.z+=.26*Math.sin(Math.PI*align);
      }
      obj.position.copy(pos).add(offset.applyQuaternion(inverse));
      obj.quaternion.copy(rot);
      if(gap>0 && gap<1) {
        light=Math.max(light,Math.sin(Math.PI*gap)*1.25);
        this.flash.position.set(offsets[i][0],i===3?2.2:i===0||i===4?1.6:1,.5);
      }
    }
    if(docking) light+=3*Math.exp(-Math.pow((q-.75)*26,2));
    this.flash.intensity=light;
    const turn=(n,x,y=0,z=0)=>{
      const b=this.bones[n];
      b.obj.quaternion.copy(b.rot).multiply(new T.Quaternion().setFromEuler(new T.Euler(x,y,z)));
    };
    const push=m && ['push','pull','power','repair'].includes(m.action)?Math.sin(q*Math.PI):0;
    for(const s of ['L','R']) {

      turn('UpperArm.'+s,.12+push*.91+.035*Math.sin(t*2));
      turn('Forearm.'+s,.11+.28*push);
      if(!(docking && joints[stage-1]==='Thigh.'+s)) turn('Thigh.'+s,0);
      turn('Shin.'+s,0);
      turn('Foot.'+s,0);
      turn('Hand.'+s,0);
      turn('GripInner.'+s,0);
      turn('GripOuter.'+s,0);
    }
    turn('Head',.04*Math.sin(t*2),.16*Math.sin(t*1.15)*(docking?lock:1));
    if(!this.hangar) {

      const align=docking?ease((q-.06)/.34):1;
      if(docking && stage===3) {
        const rise=ease((q-.14)/.52);
        pose(this,g,2,1-rise);
        // Keep the supporting leg folded until the hip is over the sole.
        if(rise>0) {
          const chain=['Thigh.L','Shin.L','Foot.L'].map(n=>this.bones[n].obj);
          const bent=chain.map(obj=>obj.quaternion.clone());
          pose(this,g,3,1,align);
          chain.forEach((obj,i)=>obj.quaternion.slerp(bent[i],1-rise));
        }
      } else pose(this,g,stage,1,align);
    }

    if(docking && stage===1){
      const grip=ease((q-.74)/.17);
      turn('GripInner.L',0,0,.22*grip);
      turn('GripOuter.L',0,0,-.22*grip);
    }
    // Keep legacy ring & directional cone hidden so they never collide with Robox or path step rings
    this.marker.visible=false;
    this.marker.position.set(0,1.58,1.13+.05*Math.sin(t*4));
    this.ring.visible=false;
    this.ring.position.y=(.15-(this.root.position.y-this.groundY))/scale;
    this.ring.scale.setScalar(m?.action==='scan'?1+q*5:1.54);
    this.ring.material.opacity=m?.action==='scan'?1-q:.8;
  }
}
