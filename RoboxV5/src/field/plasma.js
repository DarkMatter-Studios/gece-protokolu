import * as T from 'three';
import {pressure,pressureTime} from './pressure.js';
import {seeded} from './land.js';
import {isWar,fieldKit} from './upgrades.js';

const PI=Math.PI,smooth=T.MathUtils.smoothstep;
const energy={transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false};
// Tileable turbulence, baked once. Sampling the shared map costs far less on
// a phone than evaluating several octaves of noise per transparent fragment.
function turbulence(){
 const size=128,bytes=new Uint8Array(size*size),rand=seeded(2917);
 for(let freq=4;freq<=64;freq*=2){
   const grid=Float32Array.from({length:freq*freq},rand);
   const at=(x,y)=>grid[(x%freq)+(y%freq)*freq];
   for(let i=0;i<bytes.length;i++){
     const x=i%size*freq/size,y=Math.floor(i/size)*freq/size;
     const u=Math.floor(x),v=Math.floor(y),a=smooth(x-u,0,1),b=smooth(y-v,0,1);
     const h=(1-b)*((1-a)*at(u,v)+a*at(u+1,v))+b*((1-a)*at(u,v+1)+a*at(u+1,v+1));
     bytes[i]+=h*126*4/freq;
   }
 }
 const map=new T.DataTexture(bytes,size,size,T.RedFormat);
 map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;
 map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=map.needsUpdate=true;
 return map;
}
const common=`
 uniform float clock,power,age,alpha;
 uniform vec3 hue;
 uniform sampler2D grain;
 varying vec2 v;
 float field(vec2 at){return texture2D(grain,at).r;}
`;
function sheet(parent,geometry,uniforms,fragment,vertex=''){
 const mat=new T.ShaderMaterial({...energy,uniforms,
   vertexShader:common+`void main(){
     v=uv;vec3 p=position;
     ${vertex}
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
   fragmentShader:common+`void main(){
     vec3 c=vec3(0.);
     ${fragment}
     gl_FragColor=vec4(c,alpha);
   }`});
 mat.forceSinglePass=true;
 const m=new T.Mesh(geometry,mat);m.frustumCulled=false;parent.add(m);return m;
}

// A hollow flame envelope, with independently travelling knots in the skirt
// and ribbons at the crown. The hollow centre keeps the silhouette legible.
function mantle(parent,u){
 const shell=sheet(parent,new T.CylinderGeometry(.51,.82,1,60,18,true),u,`
   float y=v.y;
   float n=field(vec2(4.*v.x+.08*y,1.23*y-clock*1.42));
   float f=field(vec2(9.*v.x+.7*n,y*.94-clock*1.67));
   float crest=.06+.91*pow(n*.65+f*.47,1.23);
   float line=abs(y-crest);
   float rim=exp(-line*65.)*.95;
   float flame=smoothstep(y-.01,y+.13,crest)*(.08+.64*pow(f,2.));
   float streak=pow(max(0.,1.-abs(f-.54)*16.),3.)*flame;
   float fade=smoothstep(.0,.064,y)*(1.-smoothstep(.76,1.,y));
   c=fade*(hue*(rim+flame+streak*1.75)+vec3(.87,.91,1.)*(.31*rim+.51*streak));
 `,`
   float h=v.y;
   float curl=field(vec2(v.x*3.,v.y*.88-clock));
   float radius=.74+.8*sin(3.14159*h)+.38*curl+.065*sin(clock*17.+v.x*56.55);
   p.xz*=radius;
   p.y=h+h*(curl-.42)*.37;
 `);
 return shell;
}

// An expanding pressure front with a hot leading edge and a turbulent wake.
function front(parent,u,half){
 const ring=sheet(parent,new T.RingGeometry(.48,1,112,1,half?PI:0,half?PI:2*PI),u,`
   float d=length(v-.5)*2.;
   float n=field(v*6.+clock*.16);
   float edge=d-.96+.044*(n-.5);
   float rim=exp(-abs(edge)*163.);
   float wake=smoothstep(.49,.97,d)*(1.-smoothstep(.94,1.,d))*pow(n,2.);
   c=hue*(.84*exp(-abs(edge)*30.)+1.7*wake)+vec3(1.,.96,.87)*rim*1.36;
 `);
 ring.rotation.x=-PI/2;
 return ring;
}

// One draw call per fountain. A per-instance seed drives the entire trajectory
// on the GPU. No particle allocation or matrix uploads during playback.
function stream(parent,u,count,kind){
 const geo=new T.InstancedBufferGeometry(),plane=new T.PlaneGeometry(1,1),rand=seeded(1901+kind);
 geo.index=plane.index;geo.attributes=plane.attributes;
 geo.setAttribute('seed',new T.InstancedBufferAttribute(Float32Array.from({length:count*4},rand),4));
 geo.instanceCount=count;
 const mat=new T.ShaderMaterial({...energy,defines:{PATH:kind},uniforms:u,
   vertexShader:common+`
   attribute vec4 seed;
   varying float lum;
   vec3 path(float q){
     float a=seed.x*6.2831853;
     #if PATH==0
       float r=(.68+seed.z*2.55)*(1.-q)+.45;
       a+=q*q*4.8+clock*1.45;
       float y=mix(.06+seed.w*3.34,.94,q*q);
       return vec3(cos(a)*r,y,sin(a)*r);
     #elif PATH==1
       float r=.51+seed.z*.95;
       a+=clock*1.86-q*1.65;
       return vec3(cos(a)*r,q*(1.75+2.02*seed.y),sin(a)*r);
     #elif PATH==2
       return vec3((seed.z-.5)*q*10.,q*(7.+seed.w*28.)-q*q*11.,seed.y*34.);
     #elif PATH==3
       float r=q*(6.+seed.z*20.);
       return vec3(r*cos(a),q*(7.+seed.w*18.)-q*q*17.,r*sin(a));
     #else
       float r=q*(11.+seed.z*28.);
       return vec3(r*cos(a),q*(seed.w-.5)*5.,abs(r*sin(a)));
     #endif
   }
   void main(){
     v=uv;
     #if PATH<2
       float q=fract(clock*(.78+seed.y*.9)+seed.x*4.);
       float w=.012+.028*seed.z;
     #else
       float q=clamp((age-seed.w*.22)*(.85+seed.z*.47),0.,1.);
       float w=.025+.067*seed.w;
     #endif
     float life=sin(3.14159*q);
     lum=max(0.,life)*(.57+.63*seed.y);
     vec4 a=modelViewMatrix*vec4(path(q),1.);
     vec4 b=modelViewMatrix*vec4(path(max(0.,q-.013-.036*seed.w)),1.);
     vec2 d=normalize(a.xy-b.xy+vec2(.00001));
     vec4 p=mix(a,b,v.y);
     p.xy+=vec2(-d.y,d.x)*position.x*w*life;
     gl_Position=projectionMatrix*p;
   }`,
   fragmentShader:common+`
     varying float lum;
     void main(){
       float f=max(0.,1.-abs(2.*v.x-1.));
       gl_FragColor=vec4((hue+vec3(.88)*f*f)*f,(1.-v.y*v.y)*alpha*lum);
     }`});
 mat.forceSinglePass=true;
 const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;parent.add(mesh);return mesh;
}

function flare(parent,u){
 const m=sheet(parent,new T.PlaneGeometry(),u,`
   vec2 q=abs(v-.5)*2.;
   float r=length(q);
   float core=exp(-r*29.);
   float halo=exp(-r*5.5);
   float blade=exp(-q.y*205.-q.x*4.1);
   c=hue*(halo*.6+blade)+vec3(1.,.9,.76)*(core*2.3+.6*blade);
 `);
 m.material.vertexShader=common+`void main(){
   v=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
   p.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
   gl_Position=projectionMatrix*p;
 }`;
 return m;
}

export class Plasma{
 constructor(view,stage){
   const mobile=matchMedia('(pointer:coarse)').matches;
   const reduced=this.reduced=view.energy.reduced;
   const count=reduced?46:mobile?124:228;
   const map=turbulence();
   const vars=()=>({grain:{value:map},hue:{value:new T.Vector3()},power:{value:0},
     alpha:{value:0},age:{value:0},clock:{value:0}});
   const a=this.intake=vars(),b=this.impact=vars();
   const charge=this.charge=new T.Group();view.scene.add(charge);
   this.shell=mantle(charge,a);
   this.halo=front(charge,a,false);
   this.spark=flare(charge,a);
   stream(charge,a,count,0);stream(charge,a,count,1);
   const debris=this.debris=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshStandardMaterial({color:0x463c41,roughness:.87,flatShading:true}),reduced?8:mobile?20:36);
   debris.frustumCulled=false;debris.instanceMatrix.setUsage(T.DynamicDrawUsage);
   charge.add(debris);this.dummy=new T.Object3D();
   this.blast=flare(stage,b);
   this.blastWave=front(stage,b,false);
   this.wave=front(stage,b,false);
   this.slash=front(stage,b,true);
   this.fountains=[2,3,4].map(k=>stream(stage,b,count*2,k));
   this.column=sheet(stage,new T.CylinderGeometry(.39,1,1,40,12,true),b,`
     float n=field(vec2(v.x*3.+v.y*.5,v.y*1.1-clock*1.28));
     float w=field(vec2(v.x*6.-n*.45,v.y*1.65-clock*2.6));
     float streak=pow(max(0.,1.-abs(n-.5)*7.),2.);
     float intensity=1.-smoothstep(.04,.47+.52*w,v.y);
     c=(hue*(n*n+streak+.37)+vec3(.68,.8,1.)*w*streak)*intensity;
   `,`
     p.y+=.5;
     p.xz*=.72+field(vec2(v.x*3.,v.y*.65-clock*2.1))*.84+v.y*v.y*2.;
   `);
   this.blade=sheet(stage,new T.PlaneGeometry(1,1,48,8),b,`
     float h=v.y;
     float n=field(vec2(3.1*v.x,h*.55-clock*1.25));
     float v1=field(vec2(7.1*v.x+.33*n,h*.47-clock*1.8));
     float border=pow(max(0.,sin(v.x*3.14159)),.36);
     float line=abs(h-border*(.54+.45*n));
     float tail=1.-smoothstep(0.,border*(.49+v1*.55)+.001,h);
     c=hue*(tail*(.52+1.55*v1)+exp(-line*78.)*.82)+vec3(1.,.93,.79)*(exp(-line*95.)+tail*pow(v1,2.));
   `,`
     p=vec3(0.,v.y,v.x);
   `);
   this.crescent=sheet(stage,new T.PlaneGeometry(1,1,120,1),b,`
     float h=1.-v.y;
     float n=field(vec2(v.x*6.-clock*1.5,h*.7));
     float edge=exp(-h*29.);
     c=hue*(1.4*exp(-h*8.)+.83*n*n*v.y)+vec3(1.,.88,.65)*edge*1.7;
   `,`
     float a=v.x*3.14159;
     float r=.65+.35*v.y;
     p=vec3(cos(a)*r,sin(a)*r,.03);
   `);
   this.crescent.rotation.y=-PI/2;
   this.shock=sheet(stage,new T.CylinderGeometry(1,1,1,80,5,true),b,`
     float n=field(vec2(7.*v.x,v.y*.72-clock*1.4));
     float edge=1.-smoothstep(.01,.18+n*.82,v.y);
     float line=exp(-abs(v.y-n*.55)*29.);
     c=hue*(.5*line+edge*(n+.4))+vec3(.94)*edge*n*n;
   `,`
     p.y+=.5;
     p.xz*=.89+.16*v.y;
   `);
 }
 update(s,view,hand,tip,lifted){
   const t=s.time,a=s.ultimate,war=isWar(s);
   const phase=a?a.t-.58:0;
   const q=a&&phase<0?smooth(a.t,0,.51):smooth(s.charge,.08,war||!fieldKit(s)?.78:2.2);
   const intensity=this.reduced?.44:1;
   const u=this.intake,b=this.impact;
   if(a?.kind==='skycut')b.hue.value.set(1,.39,.033);
   else if(a?.kind==='quake')b.hue.value.set(.035,.47,1.);
   else b.hue.value.set(1.,.031,.006);
   const show=q>0;
   this.charge.visible=show;
   if(show){
     u.clock.value=t;u.alpha.value=intensity*(.38+.54*q);u.power.value=q;
     if(a)u.hue.value.copy(b.hue.value);
     else if(war)u.hue.value.set(1.,.026,.006);
     else u.hue.value.set(.023+.977*smooth(q,.38,.84),.63,.97-.895*smooth(q,.38,.84));
     this.charge.position.set(s.x,lifted,s.z);
     const pulse=1+.044*Math.sin(t*23)+.023*Math.cos(t*34);
     const w=(.67+.54*q)*pulse;
     this.shell.scale.set(w,(1.74+q*2.81)*pulse,w);
     this.halo.scale.setScalar(1.08+q*1.25+.23*Math.sin(t*9));
     this.halo.position.y=.11+.09*Math.sin(t*8);
     this.spark.position.copy(hand).lerp(tip,.94).sub(this.charge.position);
     this.spark.scale.set(3.9+q*2,1.61+q,1);
     const o=this.dummy;
     for(let i=0;i<this.debris.count;i++){
       const theta=i*2.39996+t*(.72+i%4*.26);
       const d=1.32+.32*(i%5)-q*.16;
       const height=.12+q*(.17+i%7*.26)+.09*Math.sin(8*t+i);
       o.position.set(d*Math.sin(theta),height,d*Math.cos(theta));
       o.rotation.set(theta,3*t+i,4*t-i*.56);
       const k=q*(.025+i%6*.017);
       o.scale.set(k,k*.62,k*1.32);o.updateMatrix();this.debris.setMatrixAt(i,o.matrix);
     }
     this.debris.instanceMatrix.needsUpdate=true;
   }
   const hit=!!a&&phase>=0;
   const quake=hit&&a.kind==='quake',cut=hit&&a.kind==='skycut',sweep=hit&&a.kind==='horizon';
   this.crescent.visible=this.blade.visible=cut;
   this.slash.visible=sweep;
   this.shock.visible=quake;
   this.column.visible=this.wave.visible=quake||cut;
   this.blastWave.visible=this.blast.visible=hit;
   this.fountains[0].visible=cut;this.fountains[1].visible=quake;this.fountains[2].visible=sweep;
   if(!hit)return;
   const y=a.height||0;
   b.clock.value=t;b.age.value=phase;
   const fade=1-smooth(phase,.24,1.29);
   b.alpha.value=intensity*fade;
   const blast=pressure(a.kind,phase);
   const behind=phase-pressureTime[a.kind];
   this.blastWave.visible=behind>=0;
   this.blastWave.position.y=y+.94;
   this.blastWave.scale.setScalar(1.32+Math.max(0,behind)*43);
   const pulse=Math.exp(-phase*5.9)+.85*blast;
   this.blast.position.set(0,1.36+y,1.46);
   this.blast.scale.set(6+23*pulse,1.24+9*pulse,1);
   const radius=1.1+smooth(phase,0,1.13)*31;
   this.wave.scale.setScalar(radius*.83);
   this.wave.position.y=quake?.22+3*smooth(phase,.12,.56):.34;
   this.shock.scale.set(radius,1.4+3*fade,radius);
   this.shock.position.y=this.wave.position.y-.3;
   this.column.position.set(0,0,cut?3.9:0);
   this.column.scale.set((quake?2.5:.44)*fade,Math.max(y+3,quake?17:38)*fade,(quake?2.5:.48)*fade);
   this.crescent.position.set(0,.12,1.21);
   this.crescent.scale.setScalar(1.56+smooth(phase,0,.91)*22);
   this.blade.scale.set(1,(16+y)*fade,5+smooth(phase,0,.68)*65);
   this.slash.position.y=1.29+y;
   this.slash.scale.setScalar(1.31+smooth(phase,0,1.28)*54);
   this.fountains[2].position.y=1.29+y;
 }
}
