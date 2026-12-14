import * as T from 'three';

const V = T.Vector3;
const RED=0xff241c;
function generator(seed) {
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}

// Paint oxidation, hairline scratches and dark seams into one shared metal texture.
export function weatheredSteel() {
  const rand=generator(171), canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const c=canvas.getContext('2d');
  c.fillStyle='#ddd9d4'; c.fillRect(0,0,256,256);
  for(let i=0;i<340;i++){
    const x=rand()*256,y=rand()*256,r=rand()*32+3;
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,i%4?'#100f101d':'#823b2355');
    g.addColorStop(1,'#291b1100');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  for(let i=0;i<3500;i++) {
    c.fillStyle=i%2?'#22171142':'#ffffff66';
    c.fillRect(rand()*256,rand()*256,i%11?1:rand()*24,.9);
  }
  c.strokeStyle='#15111266';c.lineWidth=7;c.strokeRect(0,0,256,256);
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  return tex;
}

export function wreckage(group,robot,{map,rows,cols,gridToWorld,levelIndex},batch) {
  const rnd=generator(42+levelIndex), rust=[0x85392a,0x6c6058,0x504e4d,0x373638,0x9e9688,0x75201d];
  function beam(x,y,z,a,b,c,color,rx=0,ry=0,rz=0,kind=0) {
    const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz));
    m.scale(new V(a,b,c)).setPosition(x,y,z);
    batch[kind].push([m,new T.Color(color)]);
  }
  function pile(x,y,z,size,amount) {
    for(let n=0;n<amount;n++) {
      const angle=rnd()*Math.PI*2,r=rnd()*.47*size;
      beam(x+Math.sin(angle)*r,y+(.46*size-r)*rnd()+.04,z+Math.cos(angle)*r,
        (.19+rnd()*.52)*size,.037+rnd()*.07,.08+rnd()*.2,
        rust[Math.floor(rnd()*rust.length)],rnd()-.5,angle,rnd()*1.6-.8,n%6?0:2);
    }
  }
  function remnant(x,y,z,index) {
    const part=robot.pickup(index);
    part.scale.setScalar(.44);
    part.rotation.set(.22,rnd()*3,.91+rnd());
    part.position.set(x,y,z);
    part.traverse(o=>{
      if(!o.isMesh) return;
      o.castShadow=true;
      o.material.emissive.setHex(0);
      o.material.color.lerp(new T.Color(0x4d3831),.71);
      o.material.roughness=.85;
    });
    group.add(part);
  }
  // Only place debris on collision tiles. Leave the command lanes readable.
  for(let j=1;j<rows-1;j++) for(let i=0;i<cols;i++) {
    if(map[j][i]!=='#') continue;
    const {x,z}=gridToWorld(i,j);
    const h=.38+((i*7+j*3+levelIndex)%6)*.065;
    if((j===1 && i%2===0) || (j===2 && i===0) || (i+j+levelIndex)%4===1) {
      pile(x,h+.11,z,1.06,17);
      if(j===1 && (i===0||i===4||i===8)) remnant(x,h+.39,z,i===4?0:3);
    }
  }
  const back=-rows*.675-.82;
  for(let i=-7;i<=7;i++) {
    pile(i,.13,back,1.9,25);
    beam(i,.66,back-.56,.97,2.35,.19,i%3?0x494747:0x6a3026);
    for(let j=-2;j<=2;j++) beam(i+j*.18,.72,back-.43,.055,2.21,.07,0x2b2b2e);
    if(i%3===0) {
      beam(i,1.28,back,.22,3.55,.26,0x4d3330);
      beam(i,2.82,back+.17,1.5,.22,.41,0x131316);
      beam(i,2.76,back+.4,1.33,.083,.03,i%2?RED:0xffefe0,0,0,0,1);
    }
  }
  beam(0,2.6,back,13.9,.17,.28,0x423431);
  for(const s of [-1,1]) {
    for(let i=-3;i<=3;i++) pile(6.67*s,-.35,i,1.43,23);
    for(let i=0;i<3;i++) {
      beam(6.75*s,.32+i*.23,-1.9,.23,5,.23,0x665049,Math.PI/2,0,0,2);
    }
    remnant(s*6.54,.46,1.6,2);
    const light=new T.PointLight(RED,9,5);
    light.position.set(4.5*s,1.5,back+1.3);
    group.add(light);
  }
  const cableMat=new T.MeshStandardMaterial({color:0x161517,roughness:.78});
  for(let i=0;i<4;i++){
    const pts=[];
    for(let j=0;j<=12;j++) pts.push(new V(-6+j,2.61-Math.abs(Math.sin(j*Math.PI/6))*(.61+i*.18),back+.3+i*.09));
    group.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),42,.032,6),cableMat));
  }
  const origin=gridToWorld(1,map.findIndex(r=>r.includes('S')));
  const tip=origin.clone().add(new V(.88,1.23,-.5));
  const wires=[tip,new V(3.72,1.36,back+1.85),new V(-1.2,1.03,rows*.675-.55)];
  const bracket=new T.Mesh(new T.BoxGeometry(.17,.095,.12),new T.MeshStandardMaterial({color:0x716863,metalness:.46}));
  group.add(bracket);
  const arcs=wires.map((end,i)=>{
    const anchor=i===2?new V(-3.8,.46,end.z):new V(i?3:-3,2.62,back);
    const curve=new T.CatmullRomCurve3([anchor,anchor.clone().lerp(end,.3).add(new V(-.61,-.48,0)),
      anchor.clone().lerp(end,.71).add(new V(.32,.4,0)),end]);
    const cluster=new T.Group();group.add(cluster);
    const cable=new T.Mesh(new T.TubeGeometry(curve,30,.054,8),cableMat);
    cable.castShadow=true;
    cluster.add(cable);
    for(const d of [-1,1]) {
      const strand=new T.Mesh(new T.CylinderGeometry(.014,.009,.18,6),new T.MeshStandardMaterial({color:0xe19c67}));
      strand.rotation.z=.31*d;
      strand.position.copy(end).add(new V(d*.032,-.055,0));
      cluster.add(strand);
    }
    const points=new Float32Array(3*16);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(points,3));
    const bolt=new T.Line(geo,new T.LineBasicMaterial({color:0xfff8ea,toneMapped:false}));
    bolt.frustumCulled=false;
    group.add(bolt);
    const dust=new T.BufferGeometry();
    const particles=new Float32Array(3*19);
    dust.setAttribute('position',new T.BufferAttribute(particles,3));
    const spray=new T.Points(dust,new T.PointsMaterial({color:0xffbd80,size:.034,toneMapped:false}));
    spray.frustumCulled=false;
    group.add(spray);
    return {end,cluster,bolt,spray,points,particles,last:-1};
  });
  const flare=new T.PointLight(0xffead2,0,2.8);
  group.add(flare);
  let prev=-1;
  return (t,strike,audio,filming=false)=>{
    const drop=filming?T.MathUtils.smoothstep(t,2.77,4.19):1;
    arcs[0].cluster.position.y=(1-drop)*.32;
    bracket.visible=filming&&t<4.48;
    bracket.position.copy(tip).add(new V(.025,.54-2.3*Math.max(0,t-3.29)**2,.04));
    bracket.rotation.z=3*(t-3.29);
    const beat=Math.floor(t*1.2);
    const idx=strike?0:beat%3;
    const phase=strike?(t*3)%1:(t*1.2)%1;
    const {end,bolt,spray,points,particles}=arcs[idx];
    if(beat!==prev && !strike) audio?.crackle(.45+rnd()*.4);
    prev=beat;
    arcs.forEach(a=>{a.bolt.visible=false;a.spray.visible=false;});
    if(filming && idx===0) {flare.intensity=0;return;}
    bolt.visible=strike||phase<.12||(phase>.19 && phase<.24);
    spray.visible=strike||phase<.58;
    flare.position.copy(end);
    flare.intensity=bolt.visible?(strike?4.8:1.35):0;
    const dest=strike||end.clone().add(new V(.13,-.36,.05));
    if(bolt.visible) {
      for(let n=0;n<16;n++) {
        const p=n/15, v=end.clone().lerp(dest,p),amp=Math.sin(p*Math.PI)*(strike?.22:.075);
        v.x+=(rnd()-.5)*amp;v.y+=(rnd()-.5)*amp;v.z+=(rnd()-.5)*amp;
        v.toArray(points,n*3);
      }
      bolt.geometry.attributes.position.needsUpdate=true;
    }
    if(spray.visible) {
      for(let n=0;n<19;n++) {
        const age=phase*(.41+(n%5)*.17);
        particles[n*3]=end.x+Math.cos(n*1.8)*age;
        particles[n*3+1]=end.y+age*((n%7)*.21-4.9*age);
        particles[n*3+2]=end.z+Math.sin(n*2.3)*age;
      }
      spray.geometry.attributes.position.needsUpdate=true;
    }
  };
}
