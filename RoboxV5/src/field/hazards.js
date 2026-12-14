import * as T from 'three';
import {landHeight} from './land.js';

function slot(scene){
 const uniforms={color:{value:new T.Color()},progress:{value:0},hole:{value:0},beam:{value:0},alpha:{value:0}};
 const geo=new T.PlaneGeometry(2,2,24,24);
 geo.rotateX(-Math.PI/2);
 const mark=new T.Mesh(geo,new T.ShaderMaterial({
   uniforms,transparent:true,side:T.DoubleSide,depthWrite:false,toneMapped:false,
   vertexShader:`varying vec2 st;
    void main(){ st=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
   fragmentShader:`varying vec2 st; uniform vec3 color;uniform float progress,hole,beam,alpha;
    void main(){
      float d=mix(length(st),max(abs(st.x),abs(st.y)),beam);
      if(d>1.||d<hole)discard;
      float edge=1.-smoothstep(.962,1.,d);
      float rim=step(.952,d)+step(d,hole+.024);
      float wind=1.-smoothstep(.007,.038,abs(d-mix(hole,1.,progress)));
      float hatch=step(.81,fract((st.x+st.y)*11.));
      float a=.19+.17*progress+rim*.64+wind*.5+.09*hatch;
      gl_FragColor=vec4(color*(.88+.12*edge)+vec3(.46*wind+.24*rim),min(a,1.)*alpha);
    }`
 }));
 mark.visible=false;mark.renderOrder=2;scene.add(mark);
 const wall=new T.Mesh(new T.CylinderGeometry(1,1,1,42,1,true),new T.MeshBasicMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending
 }));
 const beam=new T.Mesh(new T.BoxGeometry(),wall.material);
 wall.visible=beam.visible=false;scene.add(wall,beam);
 return {mark,wall,beam,uniforms};
}
export class Hazards{
 constructor(scene){this.scene=scene;this.slots=[];}
 draw(s,floor,reduced){
   let n=0;
   for(const f of s.foes){
     const a=f.cast;if(!a)continue;
     const q=Math.min(1,a.t/a.wind),fade=1-Math.max(0,a.t-a.wind)/.52;
     for(const zone of a.zones){
       const o=this.slots[n]??=slot(this.scene);n++;
       const {mark,wall,beam,uniforms:u}=o;
       const {x,z,r,width,length,angle=0,hole}=zone;
       const sn=Math.sin(angle),cs=Math.cos(angle),w=r||width,l=r||length*.5;
       const cx=x+(r?0:sn*l),cz=z+(r?0:cs*l);
       if(o.zone!==zone||s.scars?.length){
         mark.position.set(cx,0,cz);mark.rotation.y=angle;mark.scale.set(w,1,l);
         const pos=mark.geometry.attributes.position;
         for(let j=0;j<pos.count;j++){
           const dx=pos.getX(j)*w,dz=pos.getZ(j)*l;
           pos.setY(j,floor(cx+dx*cs+dz*sn,cz-dx*sn+dz*cs)+.145);
         }
         pos.needsUpdate=true;mark.frustumCulled=false;o.zone=zone;
       }
       mark.visible=true;u.hole.value=hole?hole/r:0;
       u.beam.value=r?0:1;u.progress.value=q;u.alpha.value=fade;
       u.color.value.setHex(a.ult?0xff216c:0xff4f0c);
       const col=wall.material;
       col.color.copy(u.color.value);col.opacity=(reduced?.48:1)*fade*(a.fired?.84:.095+.14*q);
       const h=a.fired?(a.ult?13:7)*fade:.34+q*.52;
       const body=r?wall:beam;
       wall.visible=!!r;beam.visible=!r;
       body.position.set(cx,(s.scars?.length?floor:landHeight)(cx,cz)+h*.5,cz);
       body.rotation.y=angle;body.scale.set(r||w*2,h,r||l*2);
     }
   }
   for(;n<this.slots.length;n++){
     const o=this.slots[n];o.mark.visible=o.wall.visible=o.beam.visible=false;
   }
 }
}
