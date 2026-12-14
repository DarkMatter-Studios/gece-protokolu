import * as T from 'three';
import {weatheredSteel,wreckage} from './scrapyard.js';

// A single instanced batch per surface keeps the mobile draw count independent of map size.
export function buildStation(group,{map,rows,cols,tileSize,gridToWorld,levelIndex},accent,robot) {
  const batch=[[],[],[]];
  const fans=[];
  const steel=0x454448, iron=0x171619, edge=0x797676;
  const width=cols*tileSize,depth=rows*tileSize;
  function put(type,color,x,y,z,w,h,d,angle=0) {
    const matrix=new T.Matrix4().makeRotationY(angle);
    matrix.scale(new T.Vector3(w,h,d)).setPosition(x,y,z);
    batch[type].push([matrix,new T.Color(color)]);
  }
  const box=(...p)=>put(0,...p),lamp=(...p)=>put(1,...p),drum=(...p)=>put(2,...p);
  box(iron,0,-.52,0,width+.13,.71,depth+.12);
  box(edge,0,-.69,0,width+.19,.07,depth+.19);
  box(steel,0,-.92,0,width-.28,.19,depth-.28);
  const deck=[0x928e87,0x878487,0x9c8578,0x9a9492][levelIndex];
  for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
    const {x,z}=gridToWorld(i,j),k=map[j][i];
    const seed=(i*7+j*3+levelIndex)%6;
    if(k!=='#') {
      box(steel,x,-.093,z,1.32,.16,1.32);
      box(deck,x,-.02,z,1.245,.08,1.245);
      for(const s of [-1,1]) {
        box(iron,x+s*.51,.026,z+.51*s,.065,.015,.065);
        if(map[j+s][i]==='#') {
          box(iron,x,.026,z+.57*s,1.12,.02,.086);
          lamp(accent,x,.041,z+.57*s,.42,.012,.025);
        }
        if(map[j][i+s]==='#') box(edge,x+.57*s,.028,z,.06,.016,1.15);
      }
      if(k==='S') for(const s of [-1,1]) lamp(0xfff9f4,x,.035,z+s*.115,.41,.018,.051,-s*.61);
      continue;
    }
    const rim=j===0||j===rows-1;
    const h=rim?(j===0?.74:.24):.38+seed*.065;
    box(iron,x,h/2-.11,z,1.318,h+.18,1.318);
    box(steel,x,h-.04,z,1.29,.11,1.29);
    box(0x201e20,x,h+.017,z,1.15,.04,1.15);
    for(const s of [-1,1]) {
      box(edge,x+s*.51,h+.045,z,.043,.045,1.14);
      box(steel,x+s*.46,h/2-.015,z+.656,.085,h,.045);
    }
    if(rim) {
      for(const s of [-1,1]) {
        box(s===1?edge:0x81553b,x,h+.09,z+s*.29,1.36,.14,.14);
        box(iron,x-.37,h+.12,z+s*.29,.16,.18,.23);
      }
      lamp(accent,x,h+.063,z,.68,.027,.052);
      if(j===rows-1) {
        box(steel,x,-.26,z+.68,1.18,.42,.072);
        for(let a=0;a<5;a++) box(iron,x-.38+a*.12,-.24,z+.722,.068,.22,.03);
        lamp(accent,x+.37,-.26,z+.725,.23,.07,.035);
      }
    } else if(seed===1 || seed===4) {
      drum(edge,x,h+.06,z,.97,.085,.97);
      drum(0x131115,x,h+.11,z,.86,.055,.86);
      const rotor=new T.Group();
      rotor.position.set(x,h+.161,z);
      group.add(rotor);
      fans.push(rotor);
      const blade=new T.Mesh(new T.BoxGeometry(.78,.033,.115),new T.MeshStandardMaterial({color:steel}));
      for(let b=0;b<3;b++){
        const m=blade.clone();m.rotation.y=b*Math.PI/3;rotor.add(m);
      }
      drum(0x86989b,x,h+.2,z,.19,.08,.19);
    } else if(seed===3 || levelIndex===1) {
      for(let a=-1;a<=1;a++) {
        box(a?0x955536:0xc07844,x+a*.24,h+.117,z,.163,.15,1.05);
        box(iron,x,h+.228,z+.36*a,.89,.055,.085);
      }
    } else {
      for(let a=0;a<6;a++) box(steel,x,h+.09,z+a*.133-.38,.81,.08,.062);
      lamp(accent,x-.22,h+.14,z+.44,.3,.045,.05);
    }
    if(!rim) lamp(accent,x,h-.13,z+.663,.48,.038,.02);
  }
  // Service towers behind the playable lanes, with a different silhouette for each station.
  for(const i of [-4,-2,0,2,4]) {
    const x=i*tileSize,z=-depth*.5-.17;
    const h=1.23+.28*((i+5+levelIndex)%3);
    box(iron,x,h/2-.3,z,.7,h+.6,.72);
    box(edge,x,h,z,.76,.09,.75);
    for(const s of [-1,1]) lamp(accent,x+s*.21,h*.51,z+.365,.046,h*.72,.025);
    if(levelIndex===1) {
      drum(steel,x,h+.25,z,.6,.52,.6);
      drum(0xe0dad6,x,h+.54,z,.42,.06,.42);
    } else if(levelIndex===2) {
      box(0xac6337,x,h+.18,z,.28,.36,.3);
      box(edge,x,h+.4,z,2.74,.13,.26);
    } else if(levelIndex===3) {
      for(let n=0;n<5;n++) lamp(accent,x,h+.06+n*.13,z,.52,.052,.5);
    } else if(levelIndex===4 || i===-4||i===4) {
      drum(edge,x,h+.46,z,.07,.99,.07);
      lamp(0xff2620,x,h+.97,z,.095,.09,.095);
    }
  }
  const arcs=wreckage(group,robot,{map,rows,cols,gridToWorld,levelIndex},batch);
  const patina=weatheredSteel();
  batch.forEach((list,index)=>{
    const geo=index===2?new T.CylinderGeometry(.5,.5,1,16):new T.BoxGeometry();
    const mat=index===1?new T.MeshBasicMaterial():new T.MeshStandardMaterial({roughness:.69,metalness:.29,map:patina,bumpMap:patina,bumpScale:.12});
    const mesh=new T.InstancedMesh(geo,mat,list.length);
    list.forEach(([m,c],idx)=>{mesh.setMatrixAt(idx,m);mesh.setColorAt(idx,c);});
    mesh.receiveShadow=true;
    mesh.castShadow=index!==1;
    group.add(mesh);
  });
  return {fans,arcs};
}
