export const relays=['wind','foundry','array'];
export const valleySites={
 wind:{x:-85,z:-115,name:'Rüzgâr sırtı',msg:'Türbinler çalışıyor. Sinyalin batı kanalı açıldı.'},
 foundry:{x:89,z:-127,name:'Kızıl dökümhane',msg:'Doğu kanalı açık. İletinin içinde bir konum var.'},
 array:{x:4,z:-201,name:'Dinleme kulesi',msg:'Üçüncü kanalda bir çağrı işareti duyuyorum. R–04.'},
 vault:{x:-12,z:-278,name:'Sığınak 07'}
};
export const roads=[[0,-43,0,-75],[0,-75,-85,-115],[0,-75,89,-127],[-85,-115,4,-201],[89,-127,4,-201],[0,-75,4,-201],[4,-201,-12,-278]];
export const bounds={minX:-250,maxX:250,minZ:-428,maxZ:-43};
export const sectors=[
 ['glass','Cam Ormanı',-155,-88,1,'prism','oracle','medusa','runner'],
 ['dock','Kuru Tersane',157,-86,1,'yard','weaver','harpy','lancer'],
 ['reef','Mavi Yarık',-213,-192,2,'prism','medusa','weaver','oracle','runner'],
 ['kiln','Cüruf Çukuru',206,-203,2,'forge','behemoth','reaper','harpy'],
 ['bones','Dev Mezarlığı',-112,-246,2,'bones','weaver','reaper','titan','manta'],
 ['mast','Gök İskelesi',117,-255,2,'yard','harpy','lancer','wisp','bastion'],
 ['ice','Donmuş Hat',-206,-341,3,'bones','medusa','oracle','titan','sentinel'],
 ['sun','Güneş Ocağı',205,-351,3,'forge','behemoth','weaver','harpy','spire'],
 ['echo','Yankı Dizisi',-83,-378,3,'dish','oracle','manta','lancer','weaver','reaper'],
 ['crown','Kırık Taç',68,-385,4,'citadel','behemoth','oracle','weaver','warden','reaper']
].map(([id,name,x,z,tier,theme,...team])=>({id,name,x,z,tier,theme,team}));
export const sectorById=Object.fromEntries(sectors.map(o=>[o.id,o]));
for(const [a,b] of [['wind','glass'],['foundry','dock'],['glass','reef'],['dock','kiln'],
 ['reef','bones'],['kiln','mast'],['bones','array'],['array','mast'],['bones','ice'],
 ['mast','sun'],['reef','ice'],['kiln','sun'],['ice','echo'],['echo','vault'],
 ['crown','vault'],['echo','crown'],['crown','sun']]){
 const p=sectorById[a]||valleySites[a],q=sectorById[b]||valleySites[b];
 roads.push([p.x,p.z,q.x,q.z]);
}
export const landHeight=(x,z)=>{
 const d=Math.min(1,Math.max(0,(-z-46)/22));
 return d*d*(3-2*d)*(Math.sin(x*.039)*1.85+Math.sin(.068*z+.038*x)*1.23+1.09*Math.cos(.026*z-.067*x)+.17*Math.sin(.17*z+.15*x));
};
export function roadDistance(x,z){
 let best=Infinity;
 for(const [u,v,a,b] of roads){
   const t=Math.min(1,Math.max(0,((x-u)*(a-u)+(z-v)*(b-v))/((a-u)**2+(b-v)**2)));
   best=Math.min(best,Math.hypot(x-u-(a-u)*t,z-v-(b-v)*t));
 }
 return best;
}
export function seeded(seed){
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
const rand=seeded(548);
const grid=new Map(),key=(x,z)=>Math.floor(x/16)*256+Math.floor(z/16);
function register(o){
 const k=key(o.x,o.z);
 if(!grid.has(k))grid.set(k,[]);
 grid.get(k).push(o);
}
export const outcrops=[];
for(let i=0;i<475;i++){
 const x=rand()*500-250,z=-53-rand()*371,r=1.1+rand()*4.6;
 if(Math.hypot(x+12,z+278)>54&&roadDistance(x,z)>r+7&&Object.values(valleySites).every(a=>Math.hypot(a.x-x,a.z-z)>20)&&sectors.every(a=>Math.hypot(a.x-x,a.z-z)>32)){
   const o={x,z,r,h:r*(.65+rand()*2.25)};
   outcrops.push(o);register(o);
 }
}
// Structural anchors are shared with the scene, leaving clear entrances.
export const anchors=[];
for(const sector of sectors){
 for(let j=0;j<10;j++){
   const a=j*Math.PI/5,x=sector.x+Math.cos(a)*25,z=sector.z+Math.sin(a)*25;
   if(roadDistance(x,z)<7)continue;
   const o={x,z,r:2.95,sector,a,j};
   anchors.push(o);register(o);
 }
}
const sites=Object.values(valleySites);
export function blocked(x,z,r=.4){
 const k=key(x,z);
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const cell=grid.get(k+i*256+j);
   if(cell)for(const o of cell)if(Math.abs(o.x-x)<o.r+r&&Math.hypot(o.x-x,o.z-z)<o.r*.83+r)return true;
 }
 return sites.some(a=>Math.abs(a.x-x)<1.1+r&&Math.abs(a.z-z)<.72+r);
}
export function remaining(s){return relays.filter(k=>!s.network[k]);}
export const forestState=()=>({network:{},guarded:{},checkpoint:null,arrived:false,cleared:{},waypoint:null});

