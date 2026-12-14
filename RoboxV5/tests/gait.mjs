import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {gait,pose} from '../src/scene/gait.js';

const data=await readFile(new URL('../src/models/RoboxV3.glb',import.meta.url));
const {scene:root,parser}=await new GLTFLoader().parseAsync(Uint8Array.from(data).buffer,'');
const V=T.Vector3,bones={};
root.updateMatrixWorld(true);
root.traverse(obj=>{
  if(!obj.isBone) return;
  const name=parser.json.nodes[parser.associations.get(obj).nodes].name;
  bones[name]={obj,bind:obj.getWorldPosition(new V()),rot:obj.quaternion.clone(),
    inverse:obj.parent.getWorldQuaternion(new T.Quaternion()).invert()};
});
root.scale.setScalar(.515);
const movement={from:new V(),to:new V(0,0,1.35),delta:0,action:'go'};
for(const stage of [0,1,2,3]){
  let last=0;
  for(let i=0;i<=300;i++) {
    const g=gait(movement,i/300,stage);
    assert.ok(g.progress>=last-1e-8);
    last=g.progress;
    root.position.set(0,stage===3?.012-.042*Math.sin(Math.PI*g.swing)**2:stage===2?-.365:-.405,g.progress*1.35);
    pose({bones,root},g,stage,1);
    if(stage<3 && g.p>=.29 && g.p<=.86) {
      const hand=bones[g.index%2 && stage?'Hand.L':'Hand.R'].obj.getWorldPosition(new V());
      const expected=(g.index+.5)*.45+(stage===2?.04:.12)*.515;
      assert.ok(Math.abs(hand.z-expected)<.025,'grip drift stage '+stage+' '+Math.abs(hand.z-expected));
    } else if(stage===3) {
      const foot=bones[g.j%2?'Foot.L':'Foot.R'].obj.getWorldPosition(new V());
      assert.ok(Math.abs(foot.z-g.j*1.35/4)<.01);
      assert.ok(Math.abs(foot.y-.23*.515-.023)<.01);
    }
  }
  assert.equal(last,1);
}
console.log('PASS RoboxV3.glb hand and foot contacts');
