import * as T from 'three';
import {STRIKE, HEART} from '../audio/opening.js';
const V=T.Vector3;
const smooth=T.MathUtils.smoothstep;

// Camera-facing strips retain a fine white filament inside a soft ionized envelope.
export function ribbon(group,steps) {
  const geo=new T.BufferGeometry();
  const positions=new T.BufferAttribute(new Float32Array((steps+1)*6),3);
  const uv=[],indices=[];
  for(let n=0;n<=steps;n++) {
    uv.push(n/steps,0,n/steps,1);
    const i=n*2;
    if(n<steps) indices.push(i,i+1,i+2,i+2,i+1,i+3);
  }
  geo.setAttribute('position',positions);
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  const mat=new T.ShaderMaterial({
    uniforms:{tint:{value:new V(.19,.41,1)},strength:{value:0},taper:{value:0}},
    transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){
      v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 v;uniform float strength,taper;uniform vec3 tint;
      void main(){
        float d=abs(v.y*2.-1.);
        float filament=1.-smoothstep(.017,.079,d);
        float corona=exp(-d*5.3);
        vec3 rgb=vec3(1.,1.,1.)*filament*2.6+tint*corona;
        gl_FragColor=vec4(rgb,strength*(1.-taper*smoothstep(.25,1.,v.x)));
      }`
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.frustumCulled=false;
  mesh.renderOrder=4;
  group.add(mesh);
  const pts=Array.from({length:steps+1},()=>new V());
  const across=new V(),ray=new V();
  return (a,b,camera,width,noise,strength,seed,age,branch=false)=>{
    const tick=Math.floor(age*17);
    const hash=n=>{
      const f=Math.sin((n+seed*211+tick*13)*78.233)*43758.545;
      return f-Math.floor(f)-.5;
    };
    pts[0].copy(a);
    pts[steps].copy(b);
    // Midpoint displacement produces larger bends with progressively finer forks.
    for(let size=steps;size>1;size/=2){
      for(let i=0;i<steps;i+=size) {
        const j=i+size/2;
        const radius=noise*Math.pow(size/steps,.79);
        pts[j].lerpVectors(pts[i],pts[i+size],.5).addScaledVector(
          ray.set(hash(j),hash(j+119),hash(j+241)),radius);
      }
    }
    for(let i=0;i<=steps;i++) {
      const p=pts[i];
      across.subVectors(pts[Math.min(steps,i+2)],pts[Math.max(0,i-2)])
        .cross(ray.subVectors(camera.position,p)).normalize()
        .multiplyScalar(width*(branch?1-.75*i/steps:1));
      positions.setXYZ(i*2,p.x+across.x,p.y+across.y,p.z+across.z);
      positions.setXYZ(i*2+1,p.x-across.x,p.y-across.y,p.z-across.z);
    }
    positions.needsUpdate=true;
    mat.uniforms.strength.value=strength;
    mat.uniforms.taper.value=branch?1:0;
    return pts;
  };
}

export class Discharge {
  constructor(group,texture) {
    this.group=new T.Group();
    group.add(this.group);
    this.trunk=ribbon(this.group,64);
    this.forks=Array.from({length:7},()=>ribbon(this.group,16));
    this.light=new T.PointLight(0xa3caff,0,1.8);
    this.group.add(this.light);
    this.wire=new T.Sprite(new T.SpriteMaterial({map:texture,color:0x9dccff,transparent:true,
      depthWrite:false,blending:T.AdditiveBlending}));
    this.group.add(this.wire);
    this.streak=this.wire.clone();
    this.streak.material=this.wire.material.clone();
    group.add(this.streak);
  }
  update(t,lens,tip,core,beat,reduced) {
    const age=t-STRIKE;
    const live=age>=0 && age<.94;
    const charge=age> -1.58 && age<0;
    this.streak.visible=live || t>=HEART;
    this.streak.position.copy(core).add(new V(.035,0,0));
    this.streak.material.color.setHex(live?0xa3ccff:0xff3821);
    this.streak.material.opacity=live?.69:beat*.84;
    this.streak.scale.set(live?1.73:.6+beat*.83,.024+.038*beat,1);
    this.group.visible=live||charge;
    if(!this.group.visible) return;
    const start=tip.clone().add(new V(.059,-.14,.001));
    const end=live?core:tip.clone().add(new V(-.059,-.14,.001));
    const intensity=live?(.87+.13*Math.cos(age*42))*(1-smooth(age,.68,.94))
      :.21+.56*smooth(age,-1.48,0)*Math.pow(Math.sin(age*13),2);
    this.light.position.copy(start);
    this.light.intensity=(reduced?.18:.43)*intensity;
    this.wire.position.copy(start);
    this.wire.scale.setScalar(live?.39:.14+intensity*.16);
    this.wire.material.opacity=intensity;
    const pts=this.trunk(start,end,lens,live?.098:.032,live?.24:.052,intensity,2,age);
    this.forks.forEach((fork,i)=>{
      const anchor=pts[6+7*i];
      const spread=live?.22:.041;
      const tail=i===0 && live?pts[58]:anchor.clone().lerp(end,.24).add(new V(
        spread*.23,spread*Math.cos(i*3.91+age*8),spread*Math.sin(i*4.12+age*4)));
      fork(anchor,tail,lens,live?.044:.012,spread*.74,intensity*(i===0?.63:.38),i+12,age,i!==0);
    });
  }
}

// Etched glass over the cell, with radial plasma filaments and an independently lit perimeter.
export function reactorLens() {
  return new T.Mesh(new T.SphereGeometry(.101,48,28),new T.ShaderMaterial({
    uniforms:{time:{value:0},pulse:{value:0},power:{value:0}},
    vertexShader:`varying vec3 N;
      void main(){N=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec3 N;
      uniform float time,pulse,power;
      void main(){
        vec3 n=normalize(N);
        float r=length(n.xy),a=atan(n.y,n.x);
        float wave=sin(a*11.+r*7.-time*4.)*.019+sin(a*7.-r*15.+time*3.)*.014;
        float ring=exp(-abs(r-.685-wave)*54.)+exp(-abs(r-.89)*80.);
        float ribs=pow(.5+.5*cos(a*32.),3.)*smoothstep(.68,.84,r);
        float center=exp(-pow(r/(.255+.18*pulse),2.));
        float turbulence=.45+.16*sin(19.*r-time*5.+sin(a*8.))+.11*cos(a*18.+time*2.);
        float halo=exp(-abs(r-.5-wave)*6.);
        vec3 glass=vec3(.016,.008,.009)+vec3(.09)*pow(max(0.,dot(n,normalize(vec3(-.42,.64,.57)))),38.);
        vec3 fire=vec3(1.,.032,.006)*(.25+ribs*.68+halo*turbulence*1.8);
        fire+=vec3(1.,.21,.064)*ring*1.12;
        fire+=vec3(1.,.54,.25)*center*(.85+2.15*pulse);
        gl_FragColor=vec4(glass+power*fire*(.6+pulse*.53),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
}

