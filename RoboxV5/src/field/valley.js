import {settlements,region,weather} from './regions.js';
import {shatter,fracture} from './fault.js';
import * as T from 'three';
import {roads,landHeight as ground,seeded,roadDistance,outcrops,valleySites} from './land.js';
import {group,sign,ring,ice,red,ivory} from './works.js';

const V=T.Vector3,PI=Math.PI;
const rust=0x994033,steel=0x37363d,bone=0xd5c6a9,black=0x27232d;
const tint=(a,b,f)=>new T.Color(a).lerp(new T.Color(b),f);

function skyDome(){
 const dome=new T.Mesh(new T.SphereGeometry(410,48,24),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,
   uniforms:{horizon:{value:new T.Color()},zenith:{value:new T.Color()},blend:{value:0}},
   vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 ray;
   uniform vec3 horizon,zenith;uniform float blend;
   float hash(vec2 x){return fract(sin(dot(x,vec2(37.3,83.1)))*43758.34);}
   float cloud(vec2 p){
     vec2 cell=floor(p),q=fract(p);q=q*q*(3.-2.*q);
     return mix(mix(hash(cell),hash(cell+vec2(1,0)),q.x),mix(hash(cell+vec2(0,1)),hash(cell+1.),q.x),q.y);
   }
   void main(){
     vec3 d=normalize(ray), light=normalize(vec3(-.44,.195,-1.));
     float h=max(.0,d.y);
     vec3 color=mix(vec3(.89,.54,.36),vec3(.075,.108,.238),smoothstep(-.04,.62,h));
     color=mix(color,mix(horizon,zenith,smoothstep(-.09,.48,h)),blend);
     float sun=max(0.,dot(light,d));
     vec2 uv=d.xz/(h+.11)*vec2(1.,2.8);
     float n=cloud(uv)*.55+cloud(uv*2.3)*.29+cloud(uv*4.8)*.16;
     color=mix(color,vec3(.26,.22,.29)+.29*sun,smoothstep(.48,.81,n)*smoothstep(.0,.24,h)*.7);
     color+=vec3(1.,.58,.23)*(.37*pow(sun,35.)+.44*pow(sun,350.)+.98*smoothstep(.99897,.9991,sun));
     gl_FragColor=vec4(color,1.);
   }`
 }));
 dome.renderOrder=-10;return dome;
}

export class Valley{
 constructor(scene){
   const g=this.g=group(scene),rand=seeded(7464);
   const sky=this.sky=skyDome();g.add(sky);
   this.weather=weather(g);
   const tiles=new T.PlaneGeometry(576,426,288,213);tiles.rotateX(-PI/2);tiles.translate(0,-.018,-255);
   const pos=tiles.attributes.position,colors=[];
   for(let i=0;i<pos.count;i++){
     const x=pos.getX(i),z=pos.getZ(i),y=ground(x,z);
     pos.setY(i,y-.021);
     const dist=roadDistance(x,z);
     const col=tint(0x51443f,0xa9714d,.51+.17*Math.sin(x*.24+z*.2)+.25*rand()+y*.045);
     const {palette,blend,site}=region(x,z);
     const value=.46+.14*Math.sin(x*.4)+.24*Math.sin(z*.27+x*.13)+.16*rand();
     if(blend>0)col.lerp(tint(palette[1],palette[2],value),blend);
     if(site.theme==='forge'&&dist>5&&Math.sin(x*.31+z*.12+Math.sin(z*.18))>.945)col.lerp(new T.Color(0xf03e0e),blend*.87);
     if(dist<5)col.lerp(tint(0x514752,0x706063,rand()),1-T.MathUtils.smoothstep(dist,2.8,5));
     colors.push(...col.toArray());
   }
   tiles.setAttribute('color',new T.Float32BufferAttribute(colors,3));tiles.computeVertexNormals();
   const grain=new Uint8Array(128*128*4);
   for(let i=0;i<grain.length;i+=4){
     const v=Math.round(197+rand()*53+5*Math.cos(i*.68));
     grain.set([v,v,v,255],i);
   }
   const map=new T.DataTexture(grain,128,128);
   map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
   map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
   map.repeat.set(123,98);map.needsUpdate=true;
   const earth=new T.Mesh(tiles,new T.MeshStandardMaterial({map,vertexColors:true,roughness:1,flatShading:true}));
   this.quake=shatter(earth.material);
   earth.receiveShadow=true;g.add(earth);
   const geo=[new T.BoxGeometry(),new T.DodecahedronGeometry(.5),new T.CylinderGeometry(.5,.53,1,10),
     new T.ConeGeometry(.5,1,6),new T.BoxGeometry()];
   geo.push(new T.BoxGeometry(),new T.OctahedronGeometry(.5));
   const paint=new T.MeshStandardMaterial({roughness:1});
   this.paint=shatter(paint);
   const batches=geo.map(()=>[]),object=new T.Object3D();
   const part=(k,col,x,y,z,w,h,d,ax=0,ay=0,az=0)=>{
     object.position.set(x,y,z);object.scale.set(w,h,d);object.rotation.set(ax,ay,az,'YXZ');object.updateMatrix();
     batches[k].push([object.matrix.clone(),new T.Color(col)]);
   };
   const box=(...p)=>part(0,...p),rock=(...p)=>part(1,...p),cyl=(...p)=>part(2,...p),glow=(...p)=>part(4,...p);
   const fan=this.fans=[];
   // Roadside lights and faded lane paint follow the slope, including at crossings.
   for(const [a,b,c,d] of roads){
     const len=Math.hypot(c-a,d-b),dx=(c-a)/len,dz=(d-b)/len;
     for(let k=5;k<len-4;k+=5){
       const x=a+k*dx,z=b+k*dz;
       const h=ground(x,z),pitch=Math.atan2(ground(x-dx,z-dz)-ground(x+dx,z+dz),2);
       part(5,0xc4a572,x,h+.018,z,.105,.027,1.98,pitch,Math.atan2(dx,dz));
       if(k%20!==5)continue;
       for(const side of [-1,1]){
         const u=x+side*3.91*dz,v=z-side*3.91*dx,y=ground(u,v);
         box(steel,u,y+.41,v,.203,1.04,.21,0,.1,.01);
         box(rust,u,y+.61,v,.223,.29,.23);
         glow(ivory,u,y+.84,v,.23,.092,.23);
       }
     }
   }
   const tower=(x,z,h)=>{
     const y=ground(x,z);
     cyl(bone,x,y+h*.46,z,.38,h*1.1,.38);
     for(const a of [.14,.8,.86])cyl(rust,x,y+a*h,z,.44,h*.035,.44);
     box(steel,x,y+h,z,.89,.83,1.64);glow(red,x,y+h+.48,z,.35,.19,.35);
     const blade=group(g,x,y+h,z+.92);
     const geom=new T.BufferGeometry(),tri=[];
     for(let i=0;i<3;i++){
       const a=2*i*PI/3;
       for(const [u,v] of [[-.071,.09],[.053,.04],[.017,.53]])tri.push(h*(u*Math.cos(a)+v*Math.sin(a)),h*(-u*Math.sin(a)+v*Math.cos(a)),0);
     }
     geom.setAttribute('position',new T.Float32BufferAttribute(tri,3));
     blade.add(new T.Mesh(geom,new T.MeshBasicMaterial({color:bone,side:T.DoubleSide})));fan.push(blade);
   };
   for(let i=0;i<182;i++){
     const a=rand()*2*PI,x=Math.sin(a)*(340+rand()*47),z=-238+Math.cos(a)*(303+rand()*46);
     const h=28+rand()*98;
     rock(i%2?0x443340:0x633c3c,x,-12,z,44+rand()*61,h*1.42,68,rand()*.71,a,rand()*.82);
   }
   for(const {x,z,r,h} of outcrops){
     rock(0x554447,x,ground(x,z)+h*.23,z,r*2,h*1.72,r*2,.24,rand()*4,.13);
     for(let j=0;j<3;j++)rock(j%2?0x352d31:0x67453a,x+r*(rand()-.5),ground(x,z)+h*.42,z+r*(rand()-.5),r*.91,h*1.28,r,0,rand(),rand()*.24);
   }
   for(let i=0;i<3300;i++){
     const x=rand()*500-250,z=-45-rand()*387,h=ground(x,z);
     if(roadDistance(x,z)<3.94)continue;
     const r=rand()**3;
     if(i%4===0){
       rock(i%3?0x533a34:0x746258,x,h,z,.23+r,.15+r*.61,.32+rand()*.55,.1,x,.18);
     }else for(let j=0;j<3;j++){
       const len=.06+(.07+(r*.38))*rand();
       part(3,j%2?0xbb7437:0xe4ad62,x+.11*j,h+len*.33,z+r*.25,.088,len,.065,.38,rand()*4,j*.33-.31);
     }
   }
   // Ruined overhead tramway across the valley.
   for(let i=-11;i<=11;i++){
     const x=i*16,z=-155+x*.15,h=14+Math.sin(i)*.45;
     if(i%6===2||i===0)continue;
     box(steel,x,h,z,16.3,.82,4.25,0,-.15);
     for(const d of [-1,1]){
       box(rust,x,h+.58,z+d*1.63,16.32,.31,.29,0,-.15);
       if(roadDistance(x,z)>5)box(0x574446,x+d*.78,h*.41,z,1.22,h*1.25,2.01,0,0,d*.09);
       box(black,x+3*d,h-1,z,6.3,.58,2.67,0,-.15,d*.24);
     }
     glow(red,x,h-.74,z+2,1.3,.16,.17);
   }
   for(const [x,z] of [[-104,-97],[-65,-121],[-122,-152],[-101,-137],[-76,-89],[-57,-164]])tower(x,z,18+rand()*10);
   for(let i=0;i<12;i++){
     const x=65+rand()*61,z=-163+rand()*60,h=12+rand()*24;
     if(roadDistance(x,z)<9)continue;
     cyl(i%2?rust:steel,x,h*.44,z,3.38,h*1.18,3.38);
     for(let j=0;j<3;j++)cyl(bone,x,h*(.81+j*.074),z,3.75,.93,3.75);
     glow(0xff7132,x,h*1.03,z,2,.4,2);
   }
   for(let i=0;i<66;i++){
     const x=rand()*500-250,z=-438-rand()*28,h=7+rand()**2*83;
     if(Math.abs(x+12)<19)continue;
     box(i%3?0x473843:steel,x,h*.45,z,7,h*1.24,9);
     for(let j=0;j<9;j++)glow(j%4?0xffc082:red,x+rand()*5-2.5,rand()*h,z+4.55,1,.31,.08);
   }
   this.beacons={};
   for(const [id,site] of Object.entries(valleySites)){
     const {x,z}=site,h=ground(x,z);
     const station=group(g,x,h,z);
     box(steel,x,h+1.06,z,2.2,2.16,1.47);
     box(rust,x,h+2.25,z,2.4,.22,1.52);
     sign(station,site.name,0,1.69,.76,1.87,.31);
     const beacon=ring(station,ice,0,.18,0,2.95,.091);
     const ray=new T.Mesh(new T.CylinderGeometry(.12,.16,27,8),new T.MeshBasicMaterial({color:ice,transparent:true,opacity:.53,depthWrite:false,blending:T.AdditiveBlending}));
     ray.position.y=15.9;station.add(ray);
     this.beacons[id]={beacon,ray};
     for(const a of [-1,1]){
       box(black,x+a*3.47,h+2.73,z,1.1,7,.94,0,0,-.23*a);
       glow(0xff4426,x+a*3.66,h+3.7,z+.495,.23,3.77,.136,0,0,-.23*a);
       box(steel,x+a*6.6,h+.68,z-4,2.16,2.96,5.15);
       box(rust,x+a*6.6,h+2.2,z-4,2.33,.32,5.46);
     }
     if(id==='array'||id==='vault'){
       const scale=id==='vault'?1.65:1;
       for(const [r,w,c] of [[8,.95,steel],[7.01,.14,red],[6.51,.19,ivory]]){
         const mat=w>.2?new T.MeshStandardMaterial({color:c}):new T.MeshBasicMaterial({color:c});
         const arch=new T.Mesh(new T.TorusGeometry(r*scale,w*scale,6,42),mat);
         arch.position.set(0,6*scale,-5);station.add(arch);
       }
       for(let i=0;i<16;i++){
         const a=i*PI/8;
         box(i%2?rust:steel,x+Math.cos(a)*8.95*scale,h+(6+Math.sin(a)*8.95)*scale,z-5,2.96*scale,1.35,2.1,0,0,a);
       }
     }
   }
   for(let i=0;i<45;i++){
     const x=(i-22)*12;
     if(i!==22)rock(0x524042,x,0,-39,18,10+rand()*16,10,.21,.1,.2);
   }
   // The elevated evacuation line emerges behind the northern vault.
   const train=this.train=group(g,-12,7,-292);
   const trainCars=[],windowPanels=[];
   for(let i=0;i<6;i++){
     const x=i*9.6;
     trainCars.push([x,1.63,0,9.15,2.71,3.07,bone],[x,.35,0,9.31,.65,3.36,steel],
       [x,2.97,0,8.98,.45,3.27,rust],[x,1.03,0,9.23,.31,3.19,rust],
       [x,2.07,0,9.21,.97,3.09,black]);
     for(let j=-3;j<=3;j++)windowPanels.push([x+j*1.19,2.11,0,.86,.66,3.14,ivory]);
   }
   for(const data of [trainCars,windowPanels]){
     const cars=new T.InstancedMesh(geo[0],data===trainCars?new T.MeshStandardMaterial():new T.MeshBasicMaterial(),data.length);
     data.forEach(([x,y,z,w,h,d,col],j)=>{
       object.position.set(x,y,z);object.rotation.set(0,0,0);object.scale.set(w,h,d);object.updateMatrix();
       cars.setMatrixAt(j,object.matrix);cars.setColorAt(j,new T.Color(col));
     });
     train.add(cars);
   }
   for(let i=-10;i<=10;i++){
     const x=i*15;
     box(steel,x,6.6,-292,15,.83,4.61);
     box(black,x,1,-292,1.86,11.5,2.4);
     for(const d of [-1,1]){
       box(rust,x+d*2.15,4.41,-292,.89,6.16,.82,0,0,-d*.91);
       glow(i%3?ivory:red,x+d*4,6.53,-289.66,2.1,.16,.08);
     }
   }
   // Broken ceramic insulators and copper loops mark the western salt flats.
   for(let j=0;j<36;j++){
     const x=-64-rand()*90,z=-70-rand()*146;
     if(roadDistance(x,z)<9)continue;
     const h=ground(x,z),n=3+Math.floor(rand()*6);
     cyl(steel,x,h+n*.47,z,1,n,1);
     for(let i=0;i<n;i++)cyl(i%4?bone:rust,x,h+.21+i*.87,z,2.22,.5,2.22);
     glow(ice,x,h+n*.91,z,1.18,.15,1.18);
   }
   // Furnace banks on the east side of the rail yard.
   for(let j=0;j<12;j++){
     const x=52+(j%6)*12,z=-170-27*Math.floor(j/6);
     if(roadDistance(x,z)<7)continue;
     const h=ground(x,z);
     cyl(black,x,h+2.31,z,8,6,8);
     for(let k=0;k<4;k++){
       cyl(rust,x,h+1+k*1.21,z,8.46,.52,8.46);
       glow(0xff4e13,x,h+1.33+k*1.21,z,8.22,.14,8.22);
     }
     cyl(steel,x,h+6,z,5.11,2.1,5.11);
   }
   // A shattered orbital engine lies across the southern dunes. Each segment
   // uses the same box / light batches as the railway and the vault.
   for(const [x,z,r,tilt] of [[-38,-90,13,.36],[44,-232,19,-.47],[61,-238,11,.29]]){
     const y=ground(x,z)+r*.24;
     for(let i=0;i<32;i++){
       if(i===3||i===4||i===17||i===26)continue;
       const a=i*PI/16,dx=Math.cos(a)*Math.cos(tilt),dy=Math.sin(a),dz=-Math.cos(a)*Math.sin(tilt);
       const span=r*.193;
       for(const [offset,width,depth,color] of [[0,1.67,3.77,black],[1.03,.72,3.23,i%4?rust:bone]]){
         box(color,x+(r+offset)*dx,y+(r+offset)*dy,z+(r+offset)*dz,width,span,depth,0,tilt,a);
       }
       if(i%3)glow(i%5?0xff4120:ivory,x+(r-.91)*dx,y+(r-.91)*dy,z+(r-.91)*dz,.22,span*.91,3.37,0,tilt,a);
       if(i%4===0)box(steel,x+r*.81*dx,y+r*.81*dy,z+r*.81*dz,r*.51,.82,2.45,0,tilt,a);
     }
   }
   // Vault floodlights and suspended feeder cables frame the evacuation train.
   for(const side of [-1,1]){
     const x=-12+side*18,z=-288;
     box(black,x,9,z,1.46,26,1.58);
     box(rust,x,20,z,4.62,2.16,1.92);
     for(let k=-2;k<=2;k++)glow(ivory,x+k*.79,20,z+1,.64,1.36,.13);
     for(let i=0;i<14;i++){
       const u=(i+.5)/14;
       box(black,x+side*2.5,16-3.8*Math.sin(u*PI),z+u*55,.12,.14,4.08,.215*Math.cos(u*PI));
     }
     box(steel,x+side*2.5,8,z+55,.94,17,1.24);
     box(steel,x+side*1.25,16,z,3.51,.52,.65);
   }
   // Salvage gantries flank the fork by the gate.
   for(const side of [-1,1])for(let i=0;i<5;i++){
     const x=side*(8+i*3.7),z=-58-i*4.2,h=ground(x,z);
     box(black,x,h+2,z,1.23,6+i,1.3,0,0,side*.19);
     glow(i%2?ivory:red,x-side*.48,h+3,z+.71,.23,3.7,.07,0,0,side*.19);
     for(let j=0;j<6;j++)box(j%2?steel:rust,x+side*(3+rand()*5),h+.44,z+rand()*2,1+rand()*3,1.12,1.52,rand(),rand(),rand());
     if(i===0){
       box(steel,x-side*2.5,h+5,z,6.7,.8,1.9,0,0,side*.21);
       glow(ivory,x-side*2.8,h+4.45,z,5.17,.18,2.1,0,0,side*.21);
     }
   }
   settlements(part);
   const stone=new T.MeshStandardMaterial({roughness:.85,flatShading:true});
   for(const [i,list] of batches.entries()){
     const inst=new T.InstancedMesh(geo[i],i===4?new T.MeshBasicMaterial():i===5?paint:stone,list.length);
     list.forEach(([m,c],j)=>{inst.setMatrixAt(j,m);inst.setColorAt(j,c);});
     inst.castShadow=i<3;inst.receiveShadow=true;g.add(inst);
   }
   this.split=fracture([g],[paint,earth.material]);
 }
 update(s,cam){

   const {site,blend,palette}=region(s.x,s.z);
   const u=this.sky.material.uniforms;
   u.horizon.value.setHex(palette[4]);u.zenith.value.setHex(palette[5]);u.blend.value=blend;
   this.weather(s,blend,site.theme);
   const clock=s.time-(s.siege?.start??s.time);
   this.train.position.x=s.siege?-32-(clock*8)%272+(clock*8%272>166?272:0):-32;
   this.train.visible=!s.siege?.complete;
   this.sky.position.copy(cam.position);
   this.fans.forEach((m,i)=>m.rotation.z=s.time*(.46+.047*i)+i);
   for(const [id,{beacon,ray}] of Object.entries(this.beacons)){
     const done=id==='vault'?s.programs.uplink:s.network[id];
     beacon.material.color.setHex(done?0x79ff9c:ice);ray.visible=!done;
     ray.material.opacity=.48+.18*Math.sin(s.time*3);
   }
 }
}
