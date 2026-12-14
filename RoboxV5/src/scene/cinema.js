import * as T from 'three';
import { Discharge } from './discharge.js';
import {STRIKE,HEART,PERIOD,END} from '../audio/opening.js';

const smooth=T.MathUtils.smoothstep;
const V=T.Vector3;
const titles=[
  [0,'03.17   /   HURDA SAHASI','Söküm tesisi'],
  [2.55,'ELEKTRİK ARKI',''],
  [5.18,'MİNİ NÜKLEER REAKTÖR / BAŞLATILIYOR',''],
  [HEART,'TAMPON ENERJİ / 1 EB','İlk Atış'],
  [9.32,'R–04   /   İÇ SES','“Bir ses duyuyorum. İçimden geliyor.”']
];

// Depth-aware lens pass used only during the prologue.
export class Cinema {
  constructor(scene) {
    this.scene=scene;
    this.camera=new T.PerspectiveCamera(36,1,.045,36);
    this.target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)});
    this.screen=new T.Scene();
    this.ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.uniforms={
      frame:{value:this.target.texture},depth:{value:this.target.depthTexture},
      focus:{value:1},pixel:{value:new T.Vector2()},time:{value:0},ev:{value:1}
    };
    this.quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms:this.uniforms,
      vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`
        uniform sampler2D frame,depth;
        uniform vec2 pixel;
        uniform float focus,time,ev;
        varying vec2 v;
        void main(){
          float z=texture2D(depth,v).x;
          float d=.045*36./(36.-z*(36.-.045));
          float blur=smoothstep(.11,.83,abs(d-focus)/focus);
          vec3 c=texture2D(frame,v).rgb;
          vec3 glow=vec3(0.);
          for(int i=0;i<10;i++){
            float angle=float(i)*2.39996;
            vec2 dir=vec2(cos(angle),sin(angle))*sqrt(float(i)+1.)*.316;
            c+=texture2D(frame,v+dir*pixel*(.38+blur*6.)).rgb;
            vec3 h=texture2D(frame,v+dir*pixel*14.).rgb;
            glow+=max(h-.57,0.);
          }
          c=c/11.+glow*.083;
          vec2 edge=(v-.5)*vec2(1.16,1.);
          c*=ev*(1.-.85*dot(edge,edge));
          c=pow(max(c,vec3(0.)),vec3(1.06));
          float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))+floor(time*24.)*.011));
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb+=(grain-.5)*.026;
          if(time>9.32) {
            float scan=fract((time-9.32)*.57);
            float bands=1.-smoothstep(.001,.005,abs(v.y-scan));
            float dash=step(.3,fract(v.x*90.));
            gl_FragColor.rgb+=vec3(.48,.31,.24)*bands*dash;
          }
        }`
    }));
    this.screen.add(this.quad);
    this.fx=new T.Group();
    scene.add(this.fx);
    const sprite=document.createElement('canvas');
    sprite.width=sprite.height=96;
    const ctx=sprite.getContext('2d'), g=ctx.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,'white');g.addColorStop(.19,'#ffffff99');g.addColorStop(.55,'#ffffff20');g.addColorStop(1,'#ffffff00');
    ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
    this.spriteMap=new T.CanvasTexture(sprite);
    this.glow=new T.Sprite(new T.SpriteMaterial({map:this.spriteMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    this.fx.add(this.glow);
    this.arc=new Discharge(this.fx,this.spriteMap);
    const particles=new Float32Array(340*3);
    for(let i=0;i<particles.length;i+=3) {
      particles[i]=Math.random()*5-2;
      particles[i+1]=Math.random()*3;
      particles[i+2]=Math.random()*5-2.5;
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(particles,3));
    this.dust=new T.Points(geo,new T.PointsMaterial({color:0xffd4b6,size:.024,map:this.spriteMap,opacity:.43,depthWrite:false,transparent:true}));
    this.fx.add(this.dust);
    const trails=new T.BufferGeometry();
    trails.setAttribute('position',new T.BufferAttribute(new Float32Array(6*48),3));
    this.sparks=new T.LineSegments(trails,new T.LineBasicMaterial({color:0xffcf91,toneMapped:false}));
    this.sparks.frustumCulled=false;
    this.fx.add(this.sparks);
    this.contact=new T.PointLight(0xbddcff,0,2.35);
    this.fx.add(this.contact);
  }

  shoot(world,t) {
    const {robox,facility,camera}=world;
    const cue=titles.findLast(c=>t>=c[0]);
    if(this.cue!==cue){
      this.cue=cue;
      document.getElementById('cue').textContent=cue[1];
      document.getElementById('line').textContent=cue[2];
    }
    const age=t-STRIKE, strike=age>=0 && age<.94;
    const phase=(t-HEART)%PERIOD;
    const beat=t<HEART?0:Math.exp(-phase*10)+.65*Math.exp(-Math.abs(phase-.213)*16);
    robox.power(t,beat);
    const core=robox.contactPoint(), base=robox.root.position.clone().setY(0);
    const tip=base.clone().add(new V(.88,1.23,-.50));
    tip.y+=.32*(1-smooth(t,2.77,4.19));
    facility.arcs(t,null,null,true);
    this.dust.position.copy(base);
    this.dust.position.y=.08*Math.sin(t*.82);
    this.dust.rotation.y=t*.045;
    this.contact.position.copy(core).add(new V(.16,.12,-.04));
    this.contact.intensity=strike?(this.reduced?.33:1.25)*(.21+Math.exp(-age*6))*(1-smooth(age,.64,.94)):0;
    this.glow.position.copy(core).add(new V(.015,0,0));
    this.glow.material.color.setHex(strike?0xfff4df:0xff2010);
    this.glow.material.opacity=strike?.82*(1-smooth(age,.68,.94)):t<HEART?0:.14+.42*beat;
    this.glow.scale.setScalar(strike?.59:.4+beat*.37);
    this.sparks.visible=age>=0 && age<1.16;
    if(this.sparks.visible) {
      const a=this.sparks.geometry.attributes.position;
      for(let i=0;i<48;i++){
        const speed=.65+(i*17%29)*.057;
        for(let j=0;j<2;j++){
          const u=Math.max(0,age-(i%9)*.024-j*.021);
          const y=core.y+u*(i%7*.49)-4.9*u*u;
          a.setXYZ(2*i+j,core.x+.035+u*speed*(.53+.44*Math.cos(i)),y,core.z+u*speed*Math.sin(13.1*i));
        }
      }
      a.needsUpdate=true;
    }

    // Wide tracking shot, insert at the copper leads, impact, macro, then pull out.
    const lens=this.camera;
    lens.aspect=camera.aspect;
    const pos=new V(),look=new V();
    let focus;
    if(t<2.55){
      const u=smooth(t,0,2.7);
      pos.set(5.1-u*1.73,3.05-u*.98,1.25-u*1.35);
      look.set(.19,.69,-.82+u*.65).add(base);
      lens.fov=42-4*u;
    } else if(t<STRIKE){
      const u=smooth(t,2.55,STRIKE);
      pos.set(1.49-.16*u,.46,-.39+.56*u);
      look.copy(tip).lerp(core,.15+.26*u);
      focus=tip.clone().lerp(core,smooth(t,3.58,4.37));
      lens.fov=34+u*3;
    } else if(t<5.45) {
      pos.set(1.91-age*.18,.74,.46);
      look.copy(core).lerp(tip,.45);
      lens.fov=39;
    } else if(t<9.32) {
      const u=smooth(t,5.45,9.32);
      pos.set(.9+u*.62,.2+u*.24,-.22+.6*u);
      look.copy(core).add(new V(0,0,-.041*u));
      lens.fov=29+6*u;
    } else {
      const u=smooth(t,9.32,END);
      pos.set(1.96+u*2.48,.87+1.69*u,-.69+u*1.93);
      look.set(.06,.63,-.04-.42*u).add(base);
      lens.fov=35+u*9;
    }
    pos.multiplyScalar(Math.max(1,Math.min(1.85,.86/lens.aspect)));
    lens.position.copy(look).add(pos);
    if(!this.reduced){
      const shake=age<0?0:.034*Math.exp(-age*6);
      lens.position.y+=Math.sin(t*66)*shake+beat*.008+.004*Math.sin(t*3.6);
      lens.position.z+=Math.cos(t*49)*shake+.007*Math.sin(t*2);
    }
    lens.lookAt(look);
    lens.updateProjectionMatrix();
    this.arc.update(t,lens,tip,core,beat,this.reduced);
    this.uniforms.focus.value=lens.position.distanceTo(focus||look);
    this.uniforms.time.value=t;
    this.uniforms.ev.value=(.77+beat*.13)*smooth(t,0,.6)*(1-smooth(t,END-.59,END));
  }

  draw(renderer) {
    const w=renderer.domElement.width,h=renderer.domElement.height;
    const r=Math.min(1,1150/Math.max(w,h));
    this.target.setSize(Math.max(1,Math.round(w*r)),Math.max(1,Math.round(h*r)));
    this.uniforms.pixel.value.set(1/this.target.width,1/this.target.height);
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene,this.camera);
    renderer.setRenderTarget(null);
    renderer.render(this.screen,this.ortho);
  }

  dispose() {
    this.scene.remove(this.fx);
    this.fx.traverse(o=>{if(!o.isSprite)o.geometry?.dispose();o.material?.dispose();});
    this.spriteMap.dispose();
    this.target.dispose();
    this.quad.material.dispose();
    this.quad.geometry.dispose();
  }
}

