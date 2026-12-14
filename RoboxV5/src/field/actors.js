import {hues,shell} from './beasts.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as T from 'three';
import {group,box,mesh,tube,shadow,ring,iron,ash,red,ivory,rust,ice} from './works.js';
const V=T.Vector3;
const pi=Math.PI;
export function sword(scene){
 const g=group(scene);
 const luminous=new T.MeshBasicMaterial({color:ice,toneMapped:false});
 tube(g,iron,0,-.06,0,.053,.58);
 for(let i=0;i<7;i++)tube(g,i===6?luminous:ash,0,-.28+i*.071,0,.061,.025);
 const spine=group(g,0,.23,0);
 for(const a of [-1,1]){
   box(spine,iron,.18*a,0,0,.42,.12,.136).rotation.z=.26*a;
   box(spine,luminous,.22*a,.027,.071,.28,.022,.012).rotation.z=.26*a;
 }
 tube(spine,iron,0,0,0,.151,.2).rotation.x=pi/2;
 tube(spine,luminous,0,0,0,.085,.22).rotation.x=pi/2;
 const shell=[],blade=group(spine);
 const shape=new T.Shape();
 shape.moveTo(-.105,0);shape.lineTo(-.16,.23);shape.lineTo(-.102,1.56);shape.lineTo(.025,1.88);shape.lineTo(.117,1.49);shape.lineTo(.15,.16);shape.lineTo(.1,0);shape.closePath();
 const geo=new T.ExtrudeGeometry(shape,{depth:.045,bevelSegments:1,bevelSize:.026,bevelThickness:.024});
 mesh(blade,geo,0xcbd9e1,0,0,-.023);
 for(const a of [-1,1]){
   box(blade,iron,0,.77,.051*a,.106,1.54,.011);
   box(blade,luminous,0,.84,.063*a,.034,1.5,.012);
   box(blade,luminous,.13*a,.82,0,.025,1.29,.04).rotation.z=.035*a;
   const half=group(spine,.095*a,0,0);
   box(half,rust,0,.836,0,.192,1.69,.197);
   for(let j=0;j<5;j++)box(half,j%2?0x582e24:0x955234,0,.26+j*.335,0,.2,.078,.213);
   shell.push(half);
 }
 return {g,blade,luminous,shell};
}
// Build the trim only once per model. Every squad shares the same two
// geometry buffers, but keeps its individual warning and hit colours.
const models=new Map();
const plating=new T.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.28});
function pack(g,eye){
 const buffers=[[],[]];
 for(const m of g.children){
   const geom=m.geometry.index?m.geometry.toNonIndexed():m.geometry;
   m.updateMatrix();geom.applyMatrix4(m.matrix);
   const lit=m.material===eye;
   if(!lit){
     const colors=new T.BufferAttribute(new Float32Array(geom.attributes.position.count*3),3);
     const c=m.material.color;
     for(let j=0;j<colors.count;j++)colors.setXYZ(j,c.r,c.g,c.b);
     geom.setAttribute('color',colors);
   }
   buffers[+lit].push(geom);
 }
 return buffers.map(list=>list.length?mergeGeometries(list):null);
}
export function enemy(scene){
 const g=group(scene),body=group(g,0,.84,0),legs=[],arms=[];
 const eye=new T.MeshBasicMaterial({color:red,toneMapped:false});
 const steel=new T.MeshStandardMaterial({color:0x313136,roughness:.44,metalness:.4});
 box(body,steel,0,0,0,.84,.68,.66);
 box(body,0x5a4843,0,.43,0,.64,.44,.51);
 box(body,iron,0,.45,.24,.7,.24,.13);
 box(body,eye,0,.45,.313,.49,.07,.04);
 box(body,eye,0,-.06,.35,.3,.22,.04);
 for(const a of [-1,1]){
   const arm=group(body,a*.54,.19,0);
   arms.push(arm);
   box(arm,rust,0,-.04,0,.32,.52,.6).rotation.z=.24*a;
   box(arm,steel,a*.08,-.41,.16,.24,.59,.28).rotation.x=-.35;
   box(arm,eye,a*.07,-.61,.39,.2,.053,.06);
   const leg=group(g,a*.25,.6,0);
   legs.push(leg);
   box(leg,steel,0,-.22,0,.24,.53,.26);
   box(leg,iron,0,-.46,.08,.33,.26,.46);
 }
 const fin=box(body,ivory,0,.06,0,1.85,.19,.32);
 const danger=ring(g,red,0,.037,0,1.97,.045);
 const aim=box(g,red,0,.044,4,.055,.02,8,true);
 const lock=ring(g,ivory,0,.04,0,.83,.04);
 shadow(g,.57);
 const extras=group(body);
 const trimmed=group(body);
 if(!models.has('trim')){
 for(const side of [-1,1]){
   box(trimmed,iron,side*.31,.17,.342,.14,.26,.09).rotation.z=-side*.31;
   box(trimmed,ivory,side*.29,.61,.238,.12,.079,.13).rotation.z=side*.4;
   tube(trimmed,ash,side*.401,-.08,.24,.073,.4);
   box(trimmed,iron,side*.17,-.22,.34,.29,.08,.092).rotation.z=side*.18;
 }
 for(const z of [-.36,.36])for(let j=0;j<3;j++)box(trimmed,ash,0,.06-j*.09,z,.23,.036,.012);
   models.set('trim',pack(trimmed,eye));
 }
 trimmed.clear();trimmed.add(new T.Mesh(models.get('trim')[0],plating));
 let last=null;
 const variant=kind=>{
   if(last===kind)return;
   last=kind;
   const custom=!!hues[kind];
   for(const part of body.children)part.visible=part===extras||!custom;
   const heavy=kind==='warden'||kind==='bastion'||kind==='titan';
   const flyer=['hornet','manta','wisp'].includes(kind),fast=['runner','reaper','lancer'].includes(kind);
   legs.forEach(l=>l.visible=!flyer&&(!custom||kind==='behemoth'));
   body.scale.set(heavy?1.42:fast?.76:1,fast?.8:heavy?1.21:1,heavy?1.33:1);
   if(kind==='titan')body.scale.set(1.68,1.63,1.48);
   if(custom)body.scale.setScalar(kind==='behemoth'?1.16:1);
   if(kind==='wisp')body.scale.set(.84,.83,.86);
   steel.color.setHex(kind==='lancer'?0x882a12:kind==='titan'?0x52463b:kind==='wisp'?0x243459:kind==='manta'?0x174553:kind==='reaper'?0x302336:kind==='spire'?0x655025:flyer?0x665337:heavy?0x252438:fast?0x742a24:0x313136);
   extras.clear();
   if(!kind)return;
   const install=()=>models.get(kind).forEach((geo,i)=>{
     if(geo)extras.add(new T.Mesh(geo,i?eye:plating));
   });
   if(models.has(kind))return install();
   const g=new T.Group();
   if(custom){shell(g,kind,eye);models.set(kind,pack(g,eye));install();return;}
   for(const side of [-1,1]){
     if(kind==='lancer'){
       // Twin swept tusks and a recessed amber sight.
       const x=side*.73;
       box(g,0x9e3519,x,.24,-.28,.29,.57,1.18).rotation.x=.41;
       box(g,eye,x,.5,-.61,.16,.06,.81).rotation.x=.41;
       mesh(g,new T.ConeGeometry(.205,1.62,5),0xe7c8a4,x,-.08,1.03).rotation.x=pi*.52;
       tube(g,eye,x,-.06,.43,.202,.17).rotation.x=pi/2;
       mesh(g,new T.ConeGeometry(.127,.83,4),iron,.32*side,.76,-.23).rotation.x=-.69;
       box(g,eye,.28*side,.52,.328,.27,.062,.06).rotation.z=side*.41;
     }else if(kind==='wisp'){
       // Split radial turbines at either side of the floating core.
       const x=side*.91;
       for(const [r,w,c] of [[.63,.103,0x253455],[.504,.038,eye],[.72,.026,0xbbcaef]]){
         mesh(g,new T.TorusGeometry(r,w,5,24,pi*1.51),c,x,.25,-.18).rotation.z=side===1?-pi*.72:pi*.22;
       }
       for(let j=0;j<5;j++){
         const a=j*.56-1.12;
         box(g,j%2?eye:0x557397,x+side*.96*Math.cos(a),.25+.96*Math.sin(a),-.17,.45,.116,.21).rotation.z=a*side;
       }
       mesh(g,new T.ConeGeometry(.139,.92,5),eye,side*.38,-.59,0).rotation.z=pi;
       tube(g,iron,x,.25,0,.149,.69).rotation.x=pi/2;
       tube(g,eye,x,.25,.318,.121,.11).rotation.x=pi/2;
     }else if(kind==='titan'){
       const x=side*.82;
       box(g,0x413934,x,.21,0,.74,1.12,.96).rotation.z=-.18*side;
       for(let j=0;j<4;j++){
         const y=.62-j*.225;
         box(g,0xb07b44,x,y,.516,.73,.169,.26).rotation.z=-.12*side;
         box(g,eye,x,y-.092,.571,.54,.047,.085).rotation.z=-.12*side;
       }
       tube(g,iron,x,.79,-.31,.18,.85);
       tube(g,eye,x,1.21,-.31,.135,.044);
       tube(g,iron,x,-.43,.39,.32,.64);
       tube(g,eye,x,-.68,.39,.334,.056);
       box(g,0xc6a984,side*.26,.54,.31,.49,.22,.18).rotation.z=side*.26;
       box(g,eye,side*.23,.42,.39,.38,.05,.043).rotation.z=side*.26;
     }else if(kind==='manta'){
       // Swept segmented wings and two luminous drop pods.
       for(let j=0;j<4;j++){
         const x=side*(.63+.35*j),y=.28+.13*j,z=-.2*j;
         box(g,j%2?0x274a56:0x436474,x,y,z,.46,.17,1.46-.21*j,0,-side*.33,side*.34);
         box(g,eye,x,y+.015,z+.7-.105*j,.44,.075,.08,0,-side*.33,side*.34);
       }
       mesh(g,new T.ConeGeometry(.204,.93,6),steel,side*.67,-.29,0).rotation.x=2.68;
       tube(g,eye,side*.67,-.2,0,.145,.13);
       box(g,eye,.29*side,.57,.284,.217,.05,.05).rotation.z=.45*side;
     }else if(kind==='reaper'){
       const arc=new T.TorusGeometry(.525,.105,4,13,pi*1.22);
       mesh(g,arc,0xc2a0ad,side*1.05,-.12,.44).rotation.z=side>0?-1.62:1.1;
       mesh(g,new T.ConeGeometry(.144,.86,5),eye,side*1.49,.01,.44).rotation.z=-.3*side;
       box(g,0x48243c,.5*side,.34,-.24,.23,1.18,.28).rotation.z=-side*.48;
       box(g,eye,.58*side,.54,-.089,.051,.65,.048).rotation.z=-side*.48;
     }else if(kind==='spire'){
       const x=side*.55;
       box(g,0xb7914b,x,.18,0,.4,1.34,.77).rotation.z=-side*.15;
       for(let j=0;j<3;j++)box(g,iron,x,.16+.15*j,.39,.33,.087,.044);
       mesh(g,new T.ConeGeometry(.18,1.04,5),0x493b37,x*1.19,1.2,-.08).rotation.z=-side*.16;
       tube(g,iron,x,.66,.36,.162,.92).rotation.x=pi/2;
       tube(g,eye,x,.66,.83,.111,.051).rotation.x=pi/2;
       box(g,eye,x*1.17,.92,.065,.046,.49,.036).rotation.z=-side*.16;
     }else if(flyer){
       const rotor=mesh(g,new T.TorusGeometry(.39,.064,6,18),steel,side*.93,.32,0);
       rotor.rotation.x=pi/2;rotor.rotation.y=side*.42;
       box(g,eye,side*.93,.33,0,.03,.04,.67);
       tube(g,iron,side*.59,-.47,0,.15,.42);
       tube(g,eye,side*.59,-.71,0,.075,.18);
     }else if(fast){
       box(g,rust,.49*side,.41,0,.17,.71,.23).rotation.z=-side*.4;
       for(let j=0;j<3;j++)mesh(g,new T.ConeGeometry(.082,.69,5),ivory,side*(.49+j*.126),-.41,.54).rotation.x=2.21;
     }else if(heavy){
       box(g,steel,.69*side,.11,.33,.46,.9,.42).rotation.z=side*.12;
       box(g,eye,.71*side,.16,.551,.07,.73,.031);
       for(let i=0;i<3;i++)box(g,0xa86e48,side*.82,-.16+i*.19,.555,.14,.072,.04).rotation.z=side*.37;
       if(kind==='warden'){
         if(side>0)mesh(g,new T.TorusGeometry(.82,.04,5,22),eye,0,.34,-.47).scale.x=.94;
         mesh(g,new T.ConeGeometry(.19,.95,5),0x9c697f,side*.59,.84,0).rotation.z=-side*.46;
         box(g,eye,side*.34,.63,-.3,.092,.81,.11);
       }
     }else if(kind==='sentinel'){
       tube(g,steel,side*.44,.52,0,.132,.88).rotation.x=1.28;
       tube(g,eye,side*.44,.653,.423,.094,.05).rotation.x=1.28;
     }
   }
   models.set(kind,pack(g,eye));install();
 };
 return {g,body,legs,arms,eye,steel,fin,danger,aim,lock,variant};
}

// The mechanic is deliberately seen in profile, without a name or face close-up.
export function mentor(scene){
 const g=group(scene,1.27,0,10.7),jacket=0x806147;
 const part=(a,b,r,col)=>{
   const from=new V(...a),to=new V(...b),center=from.clone().lerp(to,.5);
   const m=tube(g,col,...center.toArray(),r,from.distanceTo(to));
   m.quaternion.setFromUnitVectors(new V(0,1,0),to.sub(from).normalize());return m;
 };
 const oval=(x,y,z,a,b,d,col)=>{
   const o=mesh(g,new T.SphereGeometry(1,14,10),col,x,y,z);
   o.scale.set(a,b,d);return o;
 };
 oval(0,.79,0,.39,.31,.28,iron);
 for(const a of [-1,1]){
   const knee=a===1?[.26,.17,.43]:[-.26,.71,.51];
   const foot=a===1?[.26,.14,-.32]:[-.26,.14,.61];
   part([a*.19,.8,0],knee,.157,iron);
   part(knee,foot,.14,iron);
   oval(...knee,.17,.16,.19,0x464145);
   oval(...foot,.151,.126,.251,iron);
   const elbow=[a*.45,1.09,.49];
   part([a*.32,1.54,.15],elbow,.135,jacket);
   part(elbow,[a*.33,1,.84],.126,jacket);
   oval(...elbow,.14,.14,.14,0x524535);
   oval(a*.31,.995,.91,.095,.093,.172,iron);
 }
 oval(0,1.22,.1,.38,.55,.29,jacket).rotation.x=.2;
 part([0,1.52,.17],[0,1.8,.24],.145,iron);
 oval(0,1.895,.29,.238,.28,.23,0x514039);
 oval(0,1.99,.26,.26,.248,.266,0x342a29);
 box(g,iron,0,1.892,.493,.414,.127,.085);
 box(g,ivory,0,1.907,.537,.29,.022,.006,true);
 box(g,iron,0,1.25,-.161,.18,.52,.093).rotation.x=.17;
 shadow(g,.57);
 return g;
}
