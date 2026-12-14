import * as T from 'three';
const V=T.Vector3, Q=T.Quaternion;
const smooth=x=>T.MathUtils.smoothstep(x,0,1);
const clamp=x=>T.MathUtils.clamp(x,0,1);

// Solve in model coordinates. Keep the gripper vertical and the sole parallel to the deck.
export function reach(bones,names,target,pole,weight) {
  const [a,b,c]=names.map(n=>bones[n]);
  const u=b.bind.clone().sub(a.bind), v=c.bind.clone().sub(b.bind);
  const axis=target.clone().sub(a.bind);
  const len=Math.min(axis.length(),u.length()+v.length()-.0001);
  axis.normalize();
  const along=(len*len+u.lengthSq()-v.lengthSq())/(2*len);
  const elbow=pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    .multiplyScalar(Math.sqrt(Math.max(0,u.lengthSq()-along*along))).addScaledVector(axis,along);
  const first=new Q().setFromUnitVectors(u.normalize(),elbow.clone().normalize());
  const lower=new Q().setFromUnitVectors(v.applyQuaternion(first).normalize(),
    axis.multiplyScalar(len).sub(elbow).normalize()).multiply(first);
  let parent=new Q();
  for(const [joint,orient] of [[a,first],[b,lower],[c,new Q()]]) {
    const local=joint.inverse.clone().multiply(parent.clone().invert()).multiply(orient)
      .multiply(joint.inverse.clone().invert()).multiply(joint.rot);
    joint.obj.quaternion.copy(joint.rot).slerp(local,weight);
    parent=orient;
  }
}

export function gait(m,q,stage) {
  const moving=m && !m.from.equals(m.to);
  const turn=moving && m.delta ? .21 : 0;
  const time=moving?clamp((q-turn)/(1-turn)):0;
  const sign=['back','pull'].includes(m?.action)?-1:1;
  const phase=time*3, index=Math.min(2,Math.floor(phase)), p=phase-index;
  const drag=smooth((p-.29)/.57);
  // The body travels only while a claw is locked onto the deck.
  const step=time*5, j=Math.min(4,Math.floor(step)), swing=step-j;
  const progress=stage<3?(index+drag)/3:clamp((j+smooth(swing)-.5)/4);
  return {time,sign,index,p,drag,j,swing,progress,turn:turn?smooth(q/turn):smooth(q)};
}

export function pose(robot,g,stage,weight,assembly=1) {
  const {p,sign,index,drag,j,swing,progress,time}=g;
  const bones=robot.bones;
  const distance=1.35/robot.root.scale.x;
  const floor=(.023-robot.root.position.y)/robot.root.scale.x;
  for(const side of ['L','R']) {
    const left=side==='L', dir=left?1:-1;
    const active=stage===0?!left:left===(index%2===1);
    const swingFoot=left===(j%2===0);
    if(stage<3) {
      const plant=smooth(p/.29)-smooth((p-.86)/.14);
      const lift=active ? p<.29?Math.sin(Math.PI*p/.29):p>.86?Math.sin(Math.PI*(p-.86)/.14):0
        :Math.sin(p*Math.PI);
      const z=(stage===2?.04:.12)+sign*(active?(.5-drag)*plant*distance/3:.17*Math.sin(2*Math.PI*p));
      reach(bones,['UpperArm.','Forearm.','Hand.'].map(n=>n+side),
        new V(dir*.96,floor+.335+.16*lift,z),new V(dir*.32,0,-1),left && stage===1?assembly:weight);
      for(const k of ['Inner','Outer']) {
        const b=bones['Grip'+k+'.'+side];
        b.obj.quaternion.copy(b.rot);
        b.obj.rotateZ((k==='Inner'?1:-1)*dir*(.17*lift-.095*plant)*weight);
      }
    }
    if(stage===2 && left) {
      // Fold the knee forward, slide the single foot up while the arms carry the load.
      reach(bones,['Thigh.L','Shin.L','Foot.L'],
        new V(.32,floor+.23+.09*Math.sin(Math.PI*drag),.47+.18*sign*Math.sin(2*Math.PI*drag)),
        new V(.38,0,1),weight*assembly);
    } else if(stage>=3) {
      const foot=swingFoot?T.MathUtils.lerp(clamp((j-1)/4),clamp((j+1)/4),smooth(swing)):j/4;
      const lift=swingFoot?.145*Math.sin(Math.PI*swing)**2:0;
      reach(bones,['Thigh.','Shin.','Foot.'].map(n=>n+side),
        new V(.32*dir,floor+.23+lift,(foot-progress)*distance*sign),new V(0,0,1),left?weight:weight*assembly);
      const arm=bones['UpperArm.'+side];
      arm.obj.rotateX(.39*dir*sign*Math.sin(time*5*Math.PI)*weight);
    }
  }
}
