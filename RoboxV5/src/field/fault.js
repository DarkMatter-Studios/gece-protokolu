import * as T from 'three';
import {landHeight} from './land.js';

// x, z, angle, intensity. Positive values fracture the ground, negative
// values cut vertically and the interval [-3,-2] cuts horizontally.
// The same profile drives the cutout, bevels, pit walls and emissive bed.
const SLOTS=8;
const header=`
 uniform vec4 scars[${SLOTS}];
 uniform float fronts[${SLOTS}];
 uniform int liveScars;
 uniform float sliceY[${SLOTS}];
 // Values above 2 encode a directed pressure front. The small one
 // only scuffs the ground. The large one cuts a tunnel through scenery.
 float bore(vec4 f,vec2 a,float front,float height){
   float radius=f.w>4.?7.5:1.35+.09*max(0.,a.y);
   float t=f.w>4.?f.w-5.:f.w-3.;
   float u=smoothstep(0.,1.8,a.y)*(1.-smoothstep(front,front+1.,a.y));
   return u*t*(1.-smoothstep(.64*radius,radius,length(vec2(a.x,height))));
 }
 float crater(float d){
   return -3.35*(1.-smoothstep(2.,12.,d))+.83*smoothstep(8.,11.8,d)*(1.-smoothstep(11.8,15.,d));
 }
 float randTile(vec2 k){return fract(sin(dot(k,vec2(31.13,71.47)))*15731.127);}
 float widthAt(float u){return 1.2+.14*sin(u*1.83)+.083*sin(u*4.92)+.043*sin(u*13.1);}
 vec2 axisOf(vec2 p,float yaw){
   vec2 forward=vec2(sin(yaw),cos(yaw));
   return vec2(dot(p,vec2(forward.y,-forward.x)),dot(p,forward));
 }
`;
function field(){
 const scars={value:Array.from({length:SLOTS},()=>new T.Vector4())};
 const fronts={value:new Float32Array(SLOTS)},liveScars={value:0};
 const sliceY={value:new Float32Array(SLOTS)};
 const update=marks=>{
   liveScars.value=Math.min(SLOTS,marks.length);
   for(let i=0;i<liveScars.value;i++){
     const a=marks[i];
     const horizontal=a.kind==='horizon';
     scars.value[i].set(a.x,a.z,a.yaw,horizontal?-2-a.amount:(a.kind==='skycut'?-1:1)*a.amount);
     if(a.kind==='nova'||a.kind==='piston'){
       scars.value[i].w=(a.kind==='nova'?5:3)+a.amount;
       sliceY.value[i]=a.height;
     }
     if(horizontal)sliceY.value[i]=surface(marks,a.x,a.z)+1.29+(a.height||0);
     fronts.value[i]=a.front;
   }
 };
 return {uniforms:{scars,fronts,liveScars,sliceY},update};
}

export function shatter(material){
 const {uniforms,update}=field();
 material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms);
   shader.vertexShader=header+'varying vec2 site; varying float broken;\n'+shader.vertexShader.replace(
     '#include <begin_vertex>',`#include <begin_vertex>
       vec2 p=position.xz;
       float scaleY=1.;
       #ifdef USE_INSTANCING
         p=instanceMatrix[3].xz;
         scaleY=max(.003,length(instanceMatrix[1].xyz));
       #endif
       broken=0.;float depth=0.,rim=0.,impact=0.;
       for(int i=0;i<liveScars;i++){
         vec4 fault=scars[i];if(fault.w==0.||fault.w<=-2.)continue;
         vec2 local=axisOf(p-fault.xy,fault.z);
         if(fault.w>2.){
           float force=bore(fault,local,fronts[i],sliceY[i]);
           depth=min(depth,-force*(fault.w>4.?2.45:.22));
           broken=max(broken,force*randTile(floor(p))*.45);
           impact=max(impact,force*.37);
         }else if(fault.w<0.){
           float t=-fault.w*(1.-smoothstep(fronts[i],fronts[i]+5.,abs(local.y)));
           float bank=t*(1.-smoothstep(1.,4.2,abs(local.x)));
           transformed.y+=bank*(.08+randTile(floor(p))*.32)/scaleY;
           #ifndef USE_INSTANCING
             transformed.xz+=sign(local.x)*bank*.53*vec2(cos(fault.z),-sin(fault.z));
           #endif
         }else{
           float d=length(p-fault.xy);
           float force=fault.w*(1.-smoothstep(fronts[i],fronts[i]+4.,d));
           float rise=randTile(floor(p));
           float drop=crater(d)*force;
           depth=min(depth,drop);rim=max(rim,drop);
           impact=max(impact,force);
           broken=max(broken,force*rise);
         }
       }
       transformed.y+=(depth+rim+broken*.67-impact*.45)/scaleY;
       #ifndef USE_INSTANCING
         transformed.xz+=(broken-.5*impact)*.58;
       #endif
       site=transformed.xz;
       #ifdef USE_INSTANCING
         site=(instanceMatrix*vec4(transformed,1.)).xz;
       #endif`);
   shader.fragmentShader=header+'varying vec2 site; varying float broken;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     float quakeForce=0.,nearHit=0.;
     for(int i=0;i<liveScars;i++){
       vec4 fault=scars[i];if(fault.w==0.||fault.w<=-2.)continue;
       vec2 a=axisOf(site-fault.xy,fault.z);
       if(fault.w>2.){
         float cut=bore(fault,a,fronts[i],sliceY[i]);
         vec2 cell=site*1.16+.31*sin(site.yx*2.46)+.037*sin(site.yx*15.);
         cell.x+=floor(cell.y)*.47;
         float seam=min(abs(fract(cell.x)-.5),abs(fract(cell.y)-.5));
         if(randTile(floor(cell+.5))>.53)seam=min(seam,abs(fract(cell.x+.5)-fract(cell.y+.5)));
         outgoingLight=mix(outgoingLight,vec3(.025,.018,.014),cut*.87);
         outgoingLight+=(fault.w>4.?vec3(3.9,.18,.022):vec3(.4,.8,1.2))*cut*
           (exp(-seam*54.)+.47*exp(-abs(cut-.55)*12.));
       }else if(fault.w<0.){
         float t=-fault.w*(1.-smoothstep(fronts[i],fronts[i]+5.,abs(a.y)));
         float edge=abs(a.x)-t*widthAt(a.y);
         if(edge<0.)discard;
         outgoingLight=mix(outgoingLight,vec3(.036,.009,.008),t*(1.-smoothstep(.02,.65,edge)));
         outgoingLight+=vec3(2.4,.41,.055)*exp(-10.*edge)*t;
       }else{
         float t=fault.w*(1.-smoothstep(fronts[i],fronts[i]+4.,length(a)));
         quakeForce=max(quakeForce,t);
         nearHit=max(nearHit,t*(1.-smoothstep(5.,35.,length(a))));
       }
     }
     if(quakeForce>0.){
           float t=quakeForce;
           vec2 cell=site*.63;
           cell+=.066*sin(cell.yx*4.93)+.015*sin(cell.yx*19.);
           cell.x+=floor(cell.y)*.42;
           vec2 edge=abs(fract(cell)-.5);
           float crack=.5-max(edge.x,edge.y);
           float diagonal=abs(fract(cell.x)-fract(cell.y));
           if(randTile(floor(cell))>.46)crack=min(crack,diagonal*.84);
           if(crack<.016*t)discard;
           outgoingLight=mix(outgoingLight,vec3(.029,.018,.028),t*(.42+.41*broken));
           outgoingLight+=vec3(.052,.37,1.1)*exp(-80.*max(0.,crack-.016*t))*t*(.13+.87*nearHit);
           outgoingLight+=vec3(.02,.12,.26)*exp(-93.*abs(broken-.52))*nearHit;
     }
     #include <opaque_fragment>`);
 };
 return update;
}

// Longitudinal strips are extruded down to the rock bed. Only their width
// changes as the rift heals. Local positions are sampled from the live terrain.
function ravine(scene){
 const segments=3072,count=(segments+1)*4,idx=[];
 const pos=new T.BufferAttribute(new Float32Array(count*3),3);
 const color=new T.BufferAttribute(new Float32Array(count*3),3);
 const geo=new T.BufferGeometry();
 for(let i=0;i<=segments;i++){
   const b=i*4;
   for(let j=0;j<4;j++){
     const edge=j===0||j===3;
     const heat=.72+.28*Math.sin(i*.728);
     color.setXYZ(b+j,edge?.103:heat,edge?.017:.126*heat,edge?.012:.008);
     const v=b+j;
     if(j<3&&i<segments)idx.push(v,v+4,v+1,v+1,v+4,v+5);
   }
 }
 geo.setIndex(idx);geo.setAttribute('position',pos);geo.setAttribute('color',color);
 const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
 const mesh=new T.Mesh(geo,mat);scene.add(mesh);
 mesh.frustumCulled=false;mesh.visible=false;
 let last='';
 return (a,marks)=>{
   mesh.visible=a?.kind==='skycut'&&a.amount>.001;
   if(!mesh.visible)return;
   const key=[a.at,a.x,a.z,a.yaw,a.amount,a.front,...marks.filter(m=>m.kind==='quake'||m.kind==='nova'||m.kind==='piston').map(m=>m.at+':'+m.amount)].join(',');
   if(last===key)return;
   last=key;
   const sin=Math.sin(a.yaw),cos=Math.cos(a.yaw);
   for(let i=0;i<=segments;i++){
     const u=(i-segments/2)*.44;
     const x=a.x+sin*u,z=a.z+cos*u;
     const width=(1.2+.14*Math.sin(u*1.83)+.083*Math.sin(u*4.92)+.043*Math.sin(u*13.1))*a.amount;
     const visible=(z< -42?Math.abs(x)<287&&z> -467:Math.abs(x)<17&&z<16)&&Math.abs(u)<a.front+3;
     if(!visible){
       for(let j=0;j<4;j++)pos.setXYZ(i*4+j,x,-18,z);
       continue;
     }
     for(let j=0;j<4;j++){
       const lip=j===0||j===3;
       const d=width*(j<2?-1:1)*(lip?1.23:.52);
       const y=surface(marks,x+d*cos,z-d*sin)+(lip?-.012:-2.92*a.amount-.12);
       pos.setXYZ(i*4+j,x+d*cos,y,z-d*sin);
     }
   }
   pos.needsUpdate=true;
 };
}
export function scars(scene){
 const update=[];
 const pit=new T.Mesh(new T.PlaneGeometry(880,880),new T.MeshBasicMaterial({color:0x13568a,side:T.DoubleSide}));
 scene.add(pit);pit.rotation.x=-Math.PI/2;
 return s=>{
   // Do not displace one seam several times when casts hit the same point.
   const marks=[];
   for(const a of s.scars||[]){
     const age=s.time-a.at;
     if(a.kind==='piston'&&age>2.5)continue;
     const mark={...a,amount:T.MathUtils.smoothstep(age,0,.24)*(1-T.MathUtils.smoothstep(age,10,13)),
       front:Math.min(720,age*720)};
     if(a.kind==='nova')mark.front=Math.min(650,age*520);
     if(a.kind==='piston'){
       mark.front=Math.min(10,age*32);
       mark.amount*=1-T.MathUtils.smoothstep(age,1.3,2.5);
     }
     const old=marks.find(m=>m.kind===a.kind&&m.x===a.x&&m.z===a.z&&m.height===a.height&&(m.kind==='quake'||m.yaw===a.yaw));
     if(old){
       old.front=Math.max(old.front,mark.front);old.amount=Math.max(old.amount,mark.amount);
     }else marks.push(mark);
   }
   const cuts=marks.filter(a=>a.kind==='skycut');
   while(update.length<cuts.length)update.push(ravine(scene));
   update.forEach((fn,i)=>fn(cuts[i],marks));
   const quake=marks.find(a=>a.kind==='quake');
   pit.visible=!!quake;
   if(quake){
     pit.position.set(0,-9,-175);
     pit.material.color.setRGB(.006,.039*quake.amount,.104*quake.amount);
   }
   return marks;
 };
}

// Characters, follow camera, debris and the GPU use the same crater profile.
export function surface(marks,x,z){
 let depth=0,rim=0;
 const smooth=T.MathUtils.smoothstep;
 for(const a of marks){
   if(a.kind==='piston'||a.kind==='nova'){
     const sn=Math.sin(a.yaw),cs=Math.cos(a.yaw),dx=x-a.x,dz=z-a.z;
     const u=dx*sn+dz*cs;
     if(u<=0||u>a.front+1)continue;
     const big=a.kind==='nova',r=big?7.5:1.35+.09*u;
     const t=a.amount*smooth(u,0,1.8)*(1-smooth(u,a.front,a.front+1));
     depth=Math.min(depth,-t*(big?2.45:.22)*(1-smooth(Math.hypot(dx*cs-dz*sn,a.height),.64*r,r)));
     continue;
   }
   if(a.kind!=='quake')continue;
   const d=Math.hypot(x-a.x,z-a.z);
   if(d>=15)continue;
   const drop=a.amount*(1-smooth(d,a.front,a.front+4))*
     (-3.35*(1-smooth(d,2,12))+.83*smooth(d,8,11.8)*(1-smooth(d,11.8,15)));
   depth=Math.min(depth,drop);rim=Math.max(rim,drop);
 }
 return landHeight(x,z)+depth+rim;
}

// Cut in world space, including triangles that span the entire split.
// Batched instances keep their draw calls and share one set of fault uniforms.
export function fracture(roots,exclude=[]){
 const {uniforms,update}=field(),seen=new Set(exclude);
 for(const root of roots)root.traverse(o=>{
   const m=o.material;
   if(!o.isMesh||!m||m.isShaderMaterial||seen.has(m))return;
   seen.add(m);
   if(!m.transparent&&m.side===T.FrontSide)m.side=T.DoubleSide;
   m.onBeforeCompile=shader=>{
     Object.assign(shader.uniforms,uniforms);
     const prefix=header+'varying vec3 sourcePoint;\n';
     shader.vertexShader=prefix+shader.vertexShader.replace('#include <project_vertex>',`
       #include <project_vertex>
       sourcePoint=vec3(0.);
       if(liveScars>0){
         mat4 world=modelMatrix;
         #ifdef USE_INSTANCING
           world=world*instanceMatrix;
         #endif
         sourcePoint=(world*vec4(transformed,1.)).xyz;
         vec3 displaced=sourcePoint;
         float depth=0.,rim=0.,shake=0.;
         for(int i=0;i<liveScars;i++){
           vec4 f=scars[i];
           vec2 p=sourcePoint.xz-f.xy;
           if(f.w>2.){
             if(f.w>4.){
               vec2 a=axisOf(p,f.z);
               float power=bore(f,a,fronts[i],sliceY[i]);
               displaced.y-=2.45*power;
             }
           }else if(f.w<=-2.){
             vec2 a=axisOf(p,f.z);
             float power=(-f.w-2.)*(1.-smoothstep(fronts[i],fronts[i]+6.,length(p)))*smoothstep(-.3,.3,a.y);
             float above=smoothstep(-.06,.06,sourcePoint.y-sliceY[i]);
             displaced.xz+=vec2(cos(f.z),-sin(f.z))*power*above*1.08;
             displaced.y+=power*(above*1.28-.13);
           }else if(f.w<0.){
             vec2 a=axisOf(p,f.z);
             float split=-f.w*(1.-smoothstep(fronts[i],fronts[i]+5.,abs(a.y)));
             float k=split*(1.-smoothstep(0.,19.,abs(a.x)));
             displaced.xz+=sign(a.x)*vec2(cos(f.z),-sin(f.z))*k*(.65+clamp(sourcePoint.y*.06,0.,3.));
             displaced.y-=k*.44;
           }else{
             float d=length(p),force=f.w*(1.-smoothstep(fronts[i],fronts[i]+4.,d));
             float drop=force*crater(d);
             depth=min(depth,drop);rim=max(rim,drop);
             shake=max(shake,force);
           }
         }
         float drift=randTile(floor(world[3].xz*2.))-.5;
         displaced.y+=depth+rim+shake*(drift*.97-.28);
         displaced.xz+=shake*drift*vec2(.85,-.51);
         mvPosition=viewMatrix*vec4(displaced,1.);
         gl_Position=projectionMatrix*mvPosition;
       }`);
     shader.fragmentShader=prefix+shader.fragmentShader.replace('#include <opaque_fragment>',`
       float shake=0.;
       for(int i=0;i<liveScars;i++){
         vec4 f=scars[i];
         vec2 p=sourcePoint.xz-f.xy;
         if(f.w>2.){
           vec2 a=axisOf(p,f.z);
           if(f.w>4.&&a.y>0.&&a.y<=fronts[i]+1.){
             float ground=smoothstep(0.,1.,clamp((-sourcePoint.z-46.)/22.,0.,1.));
             float y=ground*(1.85*sin(sourcePoint.x*.039)+1.23*sin(sourcePoint.z*.068+sourcePoint.x*.038)+1.09*cos(sourcePoint.z*.026-sourcePoint.x*.067)+.17*sin(sourcePoint.z*.17+sourcePoint.x*.15));
             float d=length(vec2(a.x,sourcePoint.y-y-1.15-sliceY[i]));
             float edge=d-7.5*(f.w-5.)*smoothstep(0.,1.8,a.y);
             if(edge<0.)discard;
             outgoingLight+=vec3(4.1,.19,.016)*exp(-edge*4.)*(f.w-5.);
           }
         }else if(f.w<=-2.){
           vec2 a=axisOf(p,f.z);
           float power=(-f.w-2.)*(1.-smoothstep(fronts[i],fronts[i]+6.,length(p)))*smoothstep(-.3,.3,a.y);
           float edge=abs(sourcePoint.y-sliceY[i])-power*(.39+min(.65,length(p)*.009));
           if(edge<0.)discard;
           outgoingLight+=vec3(3.9,.055,.019)*power*exp(-edge*7.);
         }else if(f.w<0.){
           vec2 a=axisOf(p,f.z);
           float split=-f.w*(1.-smoothstep(fronts[i],fronts[i]+5.,abs(a.y)));
           float edge=abs(a.x)-split*(widthAt(a.y)+.19*sin(sourcePoint.y*2.3)+.037*max(0.,sourcePoint.y));
           if(edge<0.)discard;
           outgoingLight+=vec3(3.5,.52,.045)*split*exp(-edge*5.);
         }else{
           shake=max(shake,f.w*(1.-smoothstep(fronts[i],fronts[i]+4.,length(p))));
         }
       }
       if(shake>0.){
         vec2 p=vec2(sourcePoint.x+sourcePoint.z*.58,sourcePoint.y+sourcePoint.z*.4);
         vec2 cut=abs(fract(p*vec2(.31,.49)+sin(p.yx*3.)*.048+sin(p.yx*9.)*.019)-.5);
         float crack=.5-max(cut.x,cut.y);
         if(crack<.018*shake)discard;
         outgoingLight=mix(outgoingLight,vec3(.032,.022,.04),.35*shake);
         outgoingLight+=vec3(.07,.31,.65)*exp(-89.*(crack-.018*shake))*shake;
       }
       #include <opaque_fragment>`);
   };
 });
 return update;
}
